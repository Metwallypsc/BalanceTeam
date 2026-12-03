const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const TEST_PORT = 5501;
const BASE = `http://127.0.0.1:${TEST_PORT}`;
let server;
let slice7EntityId;

async function request(endpoint, options) {
  const response = await fetch(BASE + endpoint, options);
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  return { response, body };
}

test.before(async () => {
  server = spawn(process.execPath, ['local-server.js'], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, PORT: String(TEST_PORT) } });
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try { if ((await request('/api/health')).response.ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Local server did not start on port 5000');
});

test.after(() => {
  server?.kill();
  const repository = require('../repository');
  const db = repository.load();
  db.objectives = db.objectives.filter(item => item.title !== 'Slice 2 objective');
  db.kpis = db.kpis.filter(item => item.name !== 'Slice 3 KPI');
  db.kpis = db.kpis.filter(item => item.name !== 'UX Flow KPI');
  db.checkIns = db.checkIns.filter(item => item.summary !== 'Slice 4 check-in');
  db.checkIns = db.checkIns.filter(item => item.summary !== 'UX Flow check-in');
  db.actions = db.actions.filter(item => item.title !== 'Slice 4 action');
  db.actions = db.actions.filter(item => item.title !== 'UX Flow action' && item.title !== 'UX KPI action');
  if (slice7EntityId) {
    db.objectives = db.objectives.filter(item => item.id !== slice7EntityId);
    db.auditLogs = db.auditLogs.filter(item => item.entityId !== slice7EntityId);
  }
  repository.save(db);
});

test('health endpoint reports local JSON storage', async () => {
  const { response, body } = await request('/api/health');
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.storage, 'local-json');
});

test('seeded records are available and UI is served', async () => {
  const data = await request('/api/data');
  assert.equal(data.response.status, 200);
  assert.ok(data.body.objectives.length >= 1);
  assert.ok(data.body.kpis.length >= 1);
  assert.ok(data.body.users.length >= 1);

  const page = await request('/');
  assert.equal(page.response.status, 200);
  assert.match(page.body, /Software OS/);
  assert.match(page.body, /users-addon\.js/);
  assert.match(page.body, /i18n-addon\.js/);
});

test('user add, edit, and delete endpoints work without changing seeded records', async () => {
  const email = `slice1-${Date.now()}@software.local`;
  const created = await request('/api/users', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({ name:'Slice 1 Test User', department:'QA', email, position:'Tester', role:'Contributor', active:true }) });
  assert.equal(created.response.status, 201);
  assert.equal(created.body.position, 'Tester');

  const edited = await request(`/api/users/${created.body.id}`, { method: 'PUT', headers: {'content-type':'application/json'}, body: JSON.stringify({ position:'QA Lead', active:false }) });
  assert.equal(edited.response.status, 200);
  assert.equal(edited.body.position, 'QA Lead');
  assert.equal(edited.body.active, false);

  const removed = await request(`/api/users/${created.body.id}`, { method: 'DELETE' });
  assert.equal(removed.response.status, 200);
  assert.equal(removed.body.ok, true);
});

test('invalid user creation is rejected', async () => {
  const result = await request('/api/users', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({ name:'Missing Email' }) });
  assert.equal(result.response.status, 400);
  assert.match(result.body.error, /required/i);
});

test('Slice 2 migrates cycles and supports objective, key-result, and observation history', async () => {
  const cycles = await request('/api/cycles');
  assert.equal(cycles.response.status, 200);
  assert.ok(cycles.body.some(cycle => cycle.name === 'Q4 2026'));

  const cycle = cycles.body.find(item => item.status === 'active');
  const existing = await request('/api/data');
  const ownerId = existing.body.users[0].id;
  const contributorId = existing.body.users[1]?.id || ownerId;
  const objective = await request('/api/okrs', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ title:'Slice 2 objective', description:'Test objective', ownerId, cycleId:cycle.id, startDate:cycle.startDate, dueDate:cycle.endDate, status:'Draft' }) });
  assert.equal(objective.response.status, 201);

  const keyResult = await request(`/api/okrs/${objective.body.id}/key-results`, { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ title:'Slice 2 key result', ownerId:contributorId, baselineValue:0, targetValue:10, unit:'releases', direction:'increase' }) });
  assert.equal(keyResult.response.status, 201);
  assert.equal(keyResult.body.observations.length, 0);

  const observation = await request(`/api/key-results/${keyResult.body.id}/observations`, { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ periodStart:'2026-12-01', periodEnd:'2026-12-07', value:4, confidence:4, comment:'Initial weekly update' }) });
  assert.equal(observation.response.status, 201);

  const duplicate = await request(`/api/key-results/${keyResult.body.id}/observations`, { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ periodStart:'2026-12-01', periodEnd:'2026-12-07', value:5 }) });
  assert.equal(duplicate.response.status, 409);

  const data = await request('/api/data');
  const stored = data.body.objectives.find(item => item.id === objective.body.id);
  assert.equal(stored.keyResults[0].observations.length, 1);
  assert.equal(stored.keyResults[0].currentValue, 4);
});

test('Slice 3 supports KPI definitions, calculated status, history, and commentary rules', async () => {
  const data = await request('/api/data');
  const ownerId = data.body.users[0].id;
  const cycleId = data.body.cycles.find(cycle => cycle.status === 'active').id;
  const created = await request('/api/kpis', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ name:'Slice 3 KPI', category:'Quality KPIs', ownerId, cycleId, unit:'%', direction:'higher_is_better', target:90, warningThreshold:75, criticalThreshold:50, frequency:'weekly', dataSource:'Test source' }) });
  assert.equal(created.response.status, 201);
  assert.equal(created.body.status, 'no_data');

  const missingComment = await request(`/api/kpis/${created.body.id}/observations`, { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ periodStart:'2026-12-08', periodEnd:'2026-12-14', value:40 }) });
  assert.equal(missingComment.response.status, 400);
  assert.equal(missingComment.body.error.code, 'COMMENT_REQUIRED');

  const observation = await request(`/api/kpis/${created.body.id}/observations`, { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ periodStart:'2026-12-08', periodEnd:'2026-12-14', value:40, comment:'Quality regression needs attention' }) });
  assert.equal(observation.response.status, 201);
  assert.equal(observation.body.calculatedStatus, 'off_track');

  const duplicate = await request(`/api/kpis/${created.body.id}/observations`, { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ periodStart:'2026-12-08', periodEnd:'2026-12-14', value:90 }) });
  assert.equal(duplicate.response.status, 409);
});

test('Slice 4 supports draft check-ins, immutable submission, and corrective actions', async () => {
  const data = await request('/api/data');
  const cycleId = data.body.cycles.find(cycle => cycle.status === 'active').id;
  const ownerId = data.body.users[0].id;
  const checkin = await request('/api/check-ins', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ cycleId, periodStart:'2026-12-15', periodEnd:'2026-12-21', submittedBy:ownerId, summary:'Slice 4 check-in', blockers:'Waiting for QA', helpNeeded:'Need a test environment' }) });
  assert.equal(checkin.response.status, 201);
  assert.equal(checkin.body.status, 'draft');

  const update = await request(`/api/check-ins/${checkin.body.id}/updates`, { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ targetType:'kpi', targetId:data.body.kpis[0].id, value:80, status:'at_risk', comment:'Delivery slipped this week' }) });
  assert.equal(update.response.status, 201);

  const submitted = await request(`/api/check-ins/${checkin.body.id}/submit`, { method:'POST' });
  assert.equal(submitted.response.status, 200);
  assert.equal(submitted.body.status, 'submitted');
  const immutable = await request(`/api/check-ins/${checkin.body.id}`, { method:'PATCH', headers:{'content-type':'application/json'}, body:JSON.stringify({ summary:'Changed after submit' }) });
  assert.equal(immutable.response.status, 409);

  const action = await request('/api/actions', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ title:'Slice 4 action', description:'Improve release readiness', ownerId, dueDate:'2026-12-31', sourceType:'checkin', sourceId:checkin.body.id }) });
  assert.equal(action.response.status, 201);
  const done = await request(`/api/actions/${action.body.id}`, { method:'PATCH', headers:{'content-type':'application/json'}, body:JSON.stringify({ status:'done' }) });
  assert.equal(done.response.status, 200);
  assert.equal(done.body.status, 'done');
});

test('Slice 5 dashboard metrics are calculated from source records', async () => {
  const dashboard = await request('/api/dashboard');
  assert.equal(dashboard.response.status, 200);
  assert.equal(typeof dashboard.body.averageObjectiveProgress, 'number');
  assert.equal(typeof dashboard.body.openActions, 'number');
  assert.equal(typeof dashboard.body.checkInCompletionRate, 'number');
  assert.ok(Array.isArray(dashboard.body.objectives));
  assert.ok(Array.isArray(dashboard.body.kpis));
  const page = await request('/');
  assert.match(page.body, /dashboard-addon\.js/);
});

test('Slice 6 reports return real data and CSV export', async () => {
  const reports = await request('/api/reports');
  assert.equal(reports.response.status, 200);
  assert.equal(reports.body.length, 3);
  const data = await request('/api/reports/data?type=monthly-kpi');
  assert.equal(data.response.status, 200);
  assert.ok(Array.isArray(data.body.kpis));
  assert.ok(data.body.generatedAt);
  const csv = await request('/api/reports/export.csv?type=monthly-kpi');
  assert.equal(csv.response.status, 200);
  assert.match(csv.response.headers.get('content-type'), /text\/csv/);
  assert.match(csv.body, /"KPI","Owner","Current","Target"/);
  const page = await request('/');
  assert.match(page.body, /report-addon\.js/);
});

test('Slice 7 enforces archive/restore permissions and records audit history', async () => {
  const data = await request('/api/data');
  const ownerId = data.body.users[0].id;
  const cycleId = data.body.cycles.find(cycle => cycle.status === 'active').id;
  const created = await request('/api/okrs', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ title:'Slice 7 objective', ownerId, cycleId, dueDate:'2026-12-31' }) });
  assert.equal(created.response.status, 201);
  const objectiveId = created.body.id;
  slice7EntityId = objectiveId;
  const archived = await request(`/api/okrs/${objectiveId}/archive`, { method:'POST' });
  assert.equal(archived.response.status, 200);
  assert.equal(archived.body.archived, true);
  const dashboard = await request('/api/dashboard');
  assert.ok(!dashboard.body.objectives.some(item => item.id === objectiveId));
  const restored = await request(`/api/okrs/${objectiveId}/restore`, { method:'POST' });
  assert.equal(restored.response.status, 200);
  assert.equal(restored.body.archived, false);
  const audit = await request('/api/audit');
  assert.equal(audit.response.status, 200);
  assert.ok(audit.body.some(item => item.action === 'archive' && item.entityId === objectiveId));
  const restricted = data.body.users.find(user => !['Workspace Administrator','Product Manager','Team Leader'].includes(user.systemRole || user.role)) || data.body.users[0];
  const denied = await request(`/api/okrs/${objectiveId}/archive`, { method:'POST', headers:{'x-user-id':restricted.id} });
  assert.equal(denied.response.status, 403);
});

test('UX journey stores KPI confidence, blocker, next action, and check-in wins', async () => {
  const data = await request('/api/data');
  const ownerId=data.body.users[0].id; const cycleId=data.body.cycles.find(c=>c.status==='active').id;
  const kpi=await request('/api/kpis',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'UX Flow KPI',ownerId,cycleId,unit:'%',direction:'higher_is_better',target:90,frequency:'weekly'})});
  assert.equal(kpi.response.status,201);
  const observation=await request(`/api/kpis/${kpi.body.id}/observations`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({value:40,periodStart:'2026-12-22',periodEnd:'2026-12-28',confidence:1,comment:'Regression',blocker:'Test environment unavailable',nextAction:'UX KPI action',actionDueDate:'2026-12-31'})});
  assert.equal(observation.response.status,201);assert.equal(observation.body.confidence,1);assert.equal(observation.body.blocker,'Test environment unavailable');assert.ok(observation.body.actionId);
  const checkin=await request('/api/check-ins',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({cycleId,periodStart:'2026-12-22',periodEnd:'2026-12-28',submittedBy:ownerId,summary:'UX Flow check-in',wins:'Shipped the update flow',blockers:'One blocker',helpNeeded:'Need QA'})});
  assert.equal(checkin.response.status,201);assert.equal(checkin.body.wins,'Shipped the update flow');
  const action=await request('/api/actions',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:'UX Flow action',ownerId,dueDate:'2026-12-31',sourceType:'checkin',sourceId:checkin.body.id})});
  assert.equal(action.response.status,201);
});

test('UX fix layer is served and objective key results remain scoped', async () => {
  const page = await request('/');
  assert.match(page.body, /ux-fix-addon\.js/);
  assert.match(page.body, /ux-fix\.css/);
  const data = await request('/api/data');
  for (const objective of data.body.objectives) {
    const titles = (objective.keyResults || []).map(item => item.title);
    assert.equal(new Set(titles).size, titles.length);
    assert.equal(typeof titles.length, 'number');
  }
});
