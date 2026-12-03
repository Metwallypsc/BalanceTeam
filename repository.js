const fs = require('node:fs');
const path = require('node:path');

const DB_FILE = path.join(__dirname, 'local-data.json');
const SCHEMA_VERSION = 4;
const roleFor = value => value || 'Developer';
const makeId = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const seed = {
  objectives: [
    { id:'obj-1', title:'Build reliable software delivery capability', description:'Create a predictable, high-quality delivery system that scales with the business.', owner:'Product Manager', level:'Department', status:'Active', quarter:'Q4 2026', progress:84, keyResults:3 },
    { id:'obj-2', title:'Make engineering health visible', description:'Give every team a shared view of the signals that matter.', owner:'Team Leader', level:'Team', status:'Completed', quarter:'Q4 2026', progress:100, keyResults:1 },
    { id:'obj-3', title:'Validate the next growth opportunities', description:'Turn customer discovery into a focused product direction.', owner:'Product Manager', level:'Company', status:'Draft', quarter:'Q1 2027', progress:32, keyResults:2 }
  ],
  kpis: [
    { id:'kpi-1', name:'Delivery On Time %', category:'Delivery KPIs', target:85, current:84, unit:'%', frequency:'Weekly', owner:'Team Leader' },
    { id:'kpi-2', name:'Bug Escape Rate', category:'Quality KPIs', target:8, current:6.4, unit:'%', frequency:'Monthly', owner:'Developer 1' },
    { id:'kpi-3', name:'Lead Time', category:'Engineering KPIs', target:5, current:3.2, unit:' days', frequency:'Weekly', owner:'Team Leader' },
    { id:'kpi-4', name:'Rework Rate', category:'Engineering KPIs', target:12, current:9, unit:'%', frequency:'Monthly', owner:'Developer 2' }
  ],
  users: [
    {id:'user-1',name:'Executive Sponsor', department:'Software Department', role:'Executive Sponsor', position:'Executive Sponsor', email:'sponsor@example.invalid', active:true}, {id:'user-2',name:'Product Manager', department:'Software Department', role:'Product Manager', position:'Product Manager', email:'product.manager@example.invalid', active:true}, {id:'user-3',name:'Team Leader', department:'Software Department', role:'Team Leader', position:'Software Team Leader', email:'team.leader@example.invalid', active:true}, {id:'user-4',name:'Developer 1', department:'Software Department', role:'Developer', position:'Senior Software Developer', email:'dev1@example.invalid', active:true}, {id:'user-5',name:'Developer 2', department:'Software Department', role:'Developer', position:'Software Developer', email:'dev2@example.invalid', active:true}, {id:'user-6',name:'Developer 3', department:'Software Department', role:'Developer', position:'Software Developer', email:'dev3@example.invalid', active:true}
  ]
};

function save(db) { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
function readRaw() { return fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) : structuredClone(seed); }
function asDate(value) { return value || new Date().toISOString().slice(0, 10); }
function migrate(input) {
  const db = input || structuredClone(seed);
  db.users = (db.users || []).map(user => ({
    ...user,
    id: user.id || makeId('user'),
    department: user.department || 'Software Department',
    position: user.position || user.role || 'Team Member',
    systemRole: user.systemRole || roleFor(user.role),
    active: user.active !== false,
    createdAt: user.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }));
  const userByName = new Map(db.users.map(user => [user.name, user]));
  db.cycles = db.cycles || [
    { id:'cycle-q4-2026', name:'Q4 2026', type:'quarterly', startDate:'2026-10-01', endDate:'2026-12-31', status:'active', createdBy:'user-2', createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() },
    { id:'cycle-q1-2027', name:'Q1 2027', type:'quarterly', startDate:'2027-01-01', endDate:'2027-03-31', status:'draft', createdBy:'user-2', createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() }
  ];
  const cycleByName = new Map(db.cycles.map(cycle => [cycle.name, cycle]));
  db.objectives = (db.objectives || []).map(objective => {
    const owner = userByName.get(objective.owner) || db.users[0];
    const cycle = cycleByName.get(objective.quarter) || db.cycles[0];
    const count = Math.max(1, Number(objective.keyResults) || 1);
    const titles = ['Deliver 90% of committed releases on time','Reduce production defects by 30%','Validate 10 market opportunities','Instrument critical services'];
    const keyResults = Array.isArray(objective.keyResults) ? objective.keyResults : Array.from({length:count}, (_, index) => ({
      id:makeId('kr'), title:titles[index] || `Measure outcome ${index + 1}`, description:'Migrated from the existing objective progress record.', ownerId:owner.id, metricType:'percentage', baselineValue:0, targetValue:100, currentValue:Number(objective.progress) || 0, unit:'%', direction:'increase', weight:1, frequency:'monthly', dueDate:cycle.endDate, status:'active', observations:[{ id:makeId('obs'), periodStart:cycle.startDate, periodEnd:cycle.endDate, value:Number(objective.progress) || 0, confidence:3, comment:'Baseline observation migrated from the existing prototype.', createdBy:owner.id, createdAt:new Date().toISOString() }], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()
    }));
    return { ...objective, owner:owner.name, ownerId:objective.ownerId || owner.id, cycleId:objective.cycleId || cycle.id, quarter:cycle.name, startDate:objective.startDate || cycle.startDate, dueDate:objective.dueDate || cycle.endDate, confidence:objective.confidence || 3, theme:objective.theme || 'Delivery', createdBy:objective.createdBy || owner.id, keyResults, updatedAt:new Date().toISOString() };
  });
  db.kpis = (db.kpis || []).map(kpi => {
    const owner = userByName.get(kpi.owner) || db.users[0]; const cycle = db.cycles[0];
    const lower = /bug|lead time|rework/i.test(kpi.name);
    const current = Number(kpi.currentValue ?? kpi.current ?? 0); const target = Number(kpi.target || 0);
    const observations = Array.isArray(kpi.observations) ? kpi.observations : [{ id:makeId('kpiobs'), periodStart:cycle.startDate, periodEnd:cycle.endDate, value:current, targetValue:target, variance:current-target, calculatedStatus:'on_track', comment:'Baseline observation migrated from the existing prototype.', createdBy:owner.id, createdAt:new Date().toISOString() }];
    return { ...kpi, owner:owner.name, ownerId:kpi.ownerId || owner.id, cycleId:kpi.cycleId || cycle.id, direction:kpi.direction || (lower?'lower_is_better':'higher_is_better'), baseline:Number(kpi.baseline ?? 0), warningThreshold:Number(kpi.warningThreshold ?? target * (lower?1.1:0.9)), criticalThreshold:Number(kpi.criticalThreshold ?? target * (lower?1.25:0.75)), dataSource:kpi.dataSource || 'Local delivery platform', status:kpi.status || 'on_track', observations, updatedAt:new Date().toISOString() };
  });
  db.objectives = (db.objectives || []).map(item => ({...item, archived:item.archived===true}));
  db.kpis = (db.kpis || []).map(item => ({...item, archived:item.archived===true}));
  db.cycles = (db.cycles || []).map(item => ({...item, archived:item.archived===true}));
  db.checkIns = db.checkIns || [];
  db.actions = (db.actions || []).map(item => ({...item, archived:item.archived===true}));
  db.auditLogs = db.auditLogs || [];
  db.schemaVersion = SCHEMA_VERSION;
  return db;
}
function load() { const migrated = migrate(readRaw()); save(migrated); return migrated; }
module.exports = { DB_FILE, SCHEMA_VERSION, load, save, migrate, makeId };
