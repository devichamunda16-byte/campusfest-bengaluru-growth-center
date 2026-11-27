import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import {
  createNewCampaign,
  createNewTask,
  deleteCampaignById,
  deleteTaskById,
  getHistoricalDataset,
  loadGrowthState,
  resetGrowthState,
  updateActiveTarget,
  updateCampaignById,
  updateTaskById,
} from './server/stateStore';
import { runCopilotChat, type ChatTurnInput } from './server/copilot';

const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health & state endpoints
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, city: 'Bengaluru', challenge: 'Challenge A - Attendee Growth' });
  });

  app.get('/api/state', (_req, res) => {
    const state = loadGrowthState();
    const historical = getHistoricalDataset();
    res.json({ state, historical });
  });

  app.post('/api/reset', (_req, res) => {
    const state = resetGrowthState();
    res.json({ state });
  });

  // Campaign CRUD
  app.post('/api/campaigns', (req, res) => {
    const body = req.body ?? {};
    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      return res.status(400).json({ error: 'Campaign name is required.' });
    }
    const result = createNewCampaign(body);
    res.status(201).json(result);
  });

  app.put('/api/campaigns/:id', (req, res) => {
    const updated = updateCampaignById(req.params.id, req.body ?? {});
    if (!updated) {
      return res.status(404).json({ error: `Campaign ${req.params.id} not found.` });
    }
    res.json(updated);
  });

  app.delete('/api/campaigns/:id', (req, res) => {
    const state = deleteCampaignById(req.params.id);
    if (!state) {
      return res.status(404).json({ error: `Campaign ${req.params.id} not found.` });
    }
    res.json({ state });
  });

  // Target updates
  app.put('/api/targets', (req, res) => {
    const state = updateActiveTarget(req.body ?? {});
    res.json({ state });
  });

  // Task CRUD
  app.post('/api/tasks', (req, res) => {
    const body = req.body ?? {};
    if (!body.title || typeof body.title !== 'string' || !body.title.trim()) {
      return res.status(400).json({ error: 'Task title is required.' });
    }
    const result = createNewTask(body);
    res.status(201).json(result);
  });

  app.patch('/api/tasks/:id', (req, res) => {
    const updated = updateTaskById(req.params.id, req.body ?? {});
    if (!updated) {
      return res.status(404).json({ error: `Task ${req.params.id} not found.` });
    }
    res.json(updated);
  });

  app.delete('/api/tasks/:id', (req, res) => {
    const state = deleteTaskById(req.params.id);
    if (!state) {
      return res.status(404).json({ error: `Task ${req.params.id} not found.` });
    }
    res.json({ state });
  });

  // Execute approved Copilot Action Proposal atomically (creates task + optional campaign patch)
  app.post('/api/copilot/execute-proposal', (req, res) => {
    const proposal = req.body?.proposal;
    if (!proposal || !proposal.title) {
      return res.status(400).json({ error: 'Valid action proposal is required.' });
    }
    if (proposal.campaignId && proposal.campaignPatch) {
      updateCampaignById(proposal.campaignId, proposal.campaignPatch);
    }
    const { state, task } = createNewTask({
      title: proposal.title,
      description: `${proposal.description}${proposal.rationale ? `\n\nData Rationale: ${proposal.rationale}` : ''}`,
      campaignId: proposal.campaignId ?? null,
      campaignName: proposal.campaignName ?? 'All Campaigns',
      ownerName: proposal.ownerName ?? 'Meera Iyer',
      deadline: proposal.deadline ?? '2025-04-06',
      status: 'todo',
      priority: proposal.priority ?? 'high',
      actionType: proposal.actionType ?? 'optimize',
      expectedImpact: proposal.expectedImpact ?? '',
      createdBy: 'copilot',
    });
    res.status(201).json({ state, task });
  });

  // Embedded AI Growth Analyst & Copilot endpoint
  app.post('/api/copilot/chat', async (req, res) => {
    try {
      const messages = Array.isArray(req.body?.messages) ? (req.body.messages as ChatTurnInput[]) : [];
      if (messages.length === 0) {
        return res.status(400).json({ error: 'At least one user message is required.' });
      }
      const contextHint = typeof req.body?.contextHint === 'string' ? req.body.contextHint : undefined;
      const payload = await runCopilotChat(messages, contextHint);
      res.json(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected Copilot error';
      const status = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') ? 429 : 500;
      res.status(status).json({ error: msg });
    }
  });

  // Serve 3-slide strategy deck HTML and downloadable PDF
  app.get('/strategy-deck', (_req, res) => {
    const deckPath = path.resolve(process.cwd(), 'slides/strategy-deck.html');
    if (!fs.existsSync(deckPath)) {
      return res.status(404).send('Strategy deck not found');
    }
    res.sendFile(deckPath);
  });

  app.get('/api/strategy-pdf', (_req, res) => {
    const pdfPath = path.resolve(process.cwd(), 'public/Ritesh_Maurya_RISA_Growth_APM_Strategy.pdf');
    if (!fs.existsSync(pdfPath)) {
      return res.status(404).json({ error: 'Strategy PDF not yet generated.' });
    }
    res.download(pdfPath, 'Ritesh_Maurya_RISA_Growth_APM_Strategy.pdf');
  });

  // Mount Vite middleware in dev, or serve dist in prod
  const distDir = path.resolve(process.cwd(), 'dist');
  if (IS_PROD && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusFest Bengaluru Growth Center running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
