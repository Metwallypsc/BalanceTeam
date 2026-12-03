import { PrismaClient, Role, ObjectiveLevel, ObjectiveStatus } from '@prisma/client';
const db = new PrismaClient();
async function main() {
  const dept = await db.department.upsert({ where: { name: 'Software Department' }, update: {}, create: { name: 'Software Department' } });
  const quarter = await db.quarter.upsert({ where: { name: 'Q4 2026' }, update: {}, create: { name: 'Q4 2026', startsAt: new Date('2026-10-01'), endsAt: new Date('2026-12-31') } });
  const people = [
    ['Executive Sponsor','sponsor@example.invalid',Role.EXECUTIVE_SPONSOR], ['Product Manager','product.manager@example.invalid',Role.PRODUCT_MANAGER], ['Team Leader','team.leader@example.invalid',Role.TEAM_LEADER], ['Developer 1','dev1@example.invalid',Role.DEVELOPER], ['Developer 2','dev2@example.invalid',Role.DEVELOPER], ['Developer 3','dev3@example.invalid',Role.DEVELOPER]
  ] as const;
  const users: Record<string,string> = {};
  for (const [name,email,role] of people) { const u = await db.user.upsert({ where: { email }, update: {}, create: { name, email, role, departmentId: dept.id } }); users[name] = u.id; }
  const objective = await db.objective.create({ data: { title: 'Build reliable software delivery capability', description: 'Create a predictable, high-quality delivery system that scales with the business.', level: ObjectiveLevel.DEPARTMENT, status: ObjectiveStatus.ACTIVE, ownerId: users['Product Manager'], departmentId: dept.id, quarterId: quarter.id, keyResults: { create: [
    { title: 'Deliver 90% of committed releases on time', description: 'Increase planning confidence and reduce delivery variance.', measurementType: 'Percentage', startingValue: 72, targetValue: 90, currentValue: 84, ownerId: users['Team Leader'] },
    { title: 'Reduce production defects by 30%', description: 'Improve quality gates across the release lifecycle.', measurementType: 'Percentage', startingValue: 18, targetValue: 12, currentValue: 14, ownerId: users['Developer 1'] },
    { title: 'Validate 10 market opportunities', description: 'Run structured discovery with customers and stakeholders.', measurementType: 'Count', startingValue: 0, targetValue: 10, currentValue: 7, ownerId: users['Product Manager'] }
  ] } } });
  await db.objective.create({ data: { title: 'Make engineering health visible', description: 'Give every team a shared view of the signals that matter.', level: ObjectiveLevel.TEAM, status: ObjectiveStatus.COMPLETED, ownerId: users['Team Leader'], departmentId: dept.id, quarterId: quarter.id, keyResults: { create: [{ title: 'Instrument critical services', description: 'Add service-level visibility.', measurementType: 'Count', startingValue: 0, targetValue: 8, currentValue: 8, ownerId: users['Developer 2'] }] } } });
  const kpis = [['Delivery On Time %','Delivery KPIs','Completed planned deliveries / Total planned deliveries',85,84,'Weekly'],['Bug Escape Rate','Quality KPIs','Production bugs / Total bugs',8,6.4,'Monthly'],['Lead Time','Engineering KPIs','Release date - approval date',5.0,3.2,'Weekly'],['Rework Rate','Engineering KPIs','Reworked items / Total items',12,9,'Monthly']];
  for (const [name,category,formula,target,currentValue,frequency] of kpis) await db.kPI.create({ data: { name, description: `${name} health signal`, category, formula, target: Number(target), currentValue: Number(currentValue), frequency: String(frequency), dataSource: 'Delivery platform', status: 'On track', ownerId: users['Team Leader'] } });
  const activities = ['Product Roadmap','Release Planning','Architecture Decisions','Quality Assurance','Stakeholder Updates'];
  for (const activity of activities) for (const [role,assignment] of [[Role.EXECUTIVE_SPONSOR,'C'],[Role.PRODUCT_MANAGER,'A'],[Role.TEAM_LEADER,'R'],[Role.DEVELOPER,'I']] as const) await db.rACI.create({ data: { activity, role, assignment, userId: users[role === Role.PRODUCT_MANAGER ? 'Product Manager' : role === Role.TEAM_LEADER ? 'Team Leader' : role === Role.EXECUTIVE_SPONSOR ? 'Executive Sponsor' : 'Developer 1'] } });
  await db.report.createMany({ data: [{ name: 'Q4 2026 OKR Report', type: 'Quarterly OKR Report', quarterId: quarter.id }, { name: 'November KPI Review', type: 'Monthly KPI Report', quarterId: quarter.id }, { name: 'Software Team Performance', type: 'Team Performance Report', quarterId: quarter.id }] });
  console.log(`Seeded objective ${objective.id}`);
}
main().finally(() => db.$disconnect());
