import express from 'express';
import cors from 'cors';
import { PrismaClient } from '@prisma/client';
const app = express(); const db = new PrismaClient();
app.use(cors()); app.use(express.json());
app.get('/api/health', (_, res) => res.json({ ok: true }));
app.get('/api/dashboard', async (_, res) => {
  const [objectives, kpis, users, departments, quarters] = await Promise.all([
    db.objective.findMany({ include: { owner: true, keyResults: true, quarter: true, department: true }, orderBy: { createdAt: 'desc' } }),
    db.kPI.findMany({ include: { owner: true, values: { orderBy: { recordedAt: 'asc' } } } }), db.user.findMany({ orderBy: { name: 'asc' } }), db.department.findMany(), db.quarter.findMany({ orderBy: { startsAt: 'desc' } })
  ]);
  const active = objectives.filter(o => o.status === 'ACTIVE'); const completed = objectives.filter(o => o.status === 'COMPLETED');
  const allKrs = objectives.flatMap(o => o.keyResults); const avg = allKrs.length ? Math.round(allKrs.reduce((s,k) => s + Math.min(100, Math.max(0, ((k.currentValue-k.startingValue)/(k.targetValue-k.startingValue))*100)), 0) / allKrs.length) : 0;
  res.json({ objectives, kpis, users, departments, quarters, summary: { active: active.length, completed: completed.length, averageKrCompletion: avg } });
});
app.get('/api/okrs', async (_, res) => res.json(await db.objective.findMany({ include: { owner: true, keyResults: { include: { owner: true } }, quarter: true }, orderBy: { updatedAt: 'desc' } })));
app.post('/api/okrs', async (req, res) => { try { const data = await db.objective.create({ data: req.body, include: { owner: true, keyResults: true } }); res.status(201).json(data); } catch { res.status(400).json({ error: 'Unable to create objective' }); } });
app.get('/api/kpis', async (_, res) => res.json(await db.kPI.findMany({ include: { owner: true, values: true }, orderBy: { name: 'asc' } })));
app.get('/api/raci', async (_, res) => res.json(await db.rACI.findMany({ include: { user: true }, orderBy: [{ activity: 'asc' }, { assignment: 'asc' }] })));
app.get('/api/users', async (_, res) => res.json(await db.user.findMany({ include: { department: true }, orderBy: { name: 'asc' } })));
app.get('/api/reports', async (_, res) => res.json(await db.report.findMany({ include: { quarter: true }, orderBy: { createdAt: 'desc' } })));
app.listen(Number(process.env.PORT || 5000), () => console.log('API listening on :5000'));
