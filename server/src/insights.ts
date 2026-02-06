import { Express } from 'express';
import { computeTabMetrics, TabMetrics } from './events';
import { getDatabase } from './database';
import { generateAdvice } from './llm';

export interface ForgottenTab {
  tabId: number;
  title: string;
  domain: string;
  url?: string;
  openAgeHours: number;
  lastActiveHours: number;
  totalFocusSeconds: number;
  evidence: string;
  suggestedAction: 'close' | 'snooze' | 'group';
}

export interface InsightsResponse {
  forgottenTabs: ForgottenTab[];
  topDomainsByTime: Array<{ domain: string; totalSeconds: number; tabCount: number }>;
  recentActivityTimeline: Array<{ ts: number; type: string; domain?: string }>;
}

// Heuristic: open >48h AND last_active >24h AND total_focus <120s
function identifyForgottenTabs(metrics: TabMetrics[]): ForgottenTab[] {
  const now = Date.now();
  const forgotten: ForgottenTab[] = [];

  for (const tab of metrics) {
    // Skip if snoozed
    if (tab.snoozedUntil && tab.snoozedUntil > now) {
      continue;
    }

    // Skip if not open
    if (!tab.isOpen) {
      continue;
    }

    const isForgotten = 
      tab.openAgeHours > 48 &&
      tab.lastActiveHours > 24 &&
      tab.totalFocusSeconds < 120;

    if (isForgotten) {
      const evidence = `Open ${Math.round(tab.openAgeHours)}h, inactive ${Math.round(tab.lastActiveHours)}h, only ${Math.round(tab.totalFocusSeconds)}s focus`;
      
      // Suggest action based on metrics
      let suggestedAction: 'close' | 'snooze' | 'group' = 'close';
      if (tab.totalFocusSeconds > 10) {
        suggestedAction = 'snooze'; // Might be useful later
      }

      forgotten.push({
        tabId: tab.tabId,
        title: tab.title,
        domain: tab.domain,
        url: tab.url,
        openAgeHours: tab.openAgeHours,
        lastActiveHours: tab.lastActiveHours,
        totalFocusSeconds: tab.totalFocusSeconds,
        evidence,
        suggestedAction
      });
    }
  }

  return forgotten.sort((a, b) => b.openAgeHours - a.openAgeHours);
}

function getTopDomainsByTime(metrics: TabMetrics[]): Array<{ domain: string; totalSeconds: number; tabCount: number }> {
  const domainMap = new Map<string, { totalSeconds: number; tabCount: number }>();

  for (const tab of metrics) {
    if (!tab.isOpen) continue;
    
    const existing = domainMap.get(tab.domain) || { totalSeconds: 0, tabCount: 0 };
    domainMap.set(tab.domain, {
      totalSeconds: existing.totalSeconds + tab.totalFocusSeconds,
      tabCount: existing.tabCount + 1
    });
  }

  return Array.from(domainMap.entries())
    .map(([domain, stats]) => ({ domain, ...stats }))
    .sort((a, b) => b.totalSeconds - a.totalSeconds)
    .slice(0, 10);
}

function getRecentActivityTimeline(minutes: number = 30): Array<{ ts: number; type: string; domain?: string }> {
  const db = getDatabase();
  const cutoff = Date.now() - (minutes * 60 * 1000);

  const events = db.prepare(`
    SELECT ts, type, payload_json
    FROM events
    WHERE ts > ?
    ORDER BY ts DESC
    LIMIT 100
  `).all(cutoff) as any[];

  return events.map(event => {
    const payload = JSON.parse(event.payload_json);
    return {
      ts: event.ts,
      type: event.type,
      domain: payload.domain
    };
  });
}

export function setupInsightsRoutes(app: Express) {
  // Get insights
  app.get('/api/insights', (req, res) => {
    try {
      const metrics = computeTabMetrics();
      const forgottenTabs = identifyForgottenTabs(metrics);
      const topDomains = getTopDomainsByTime(metrics);
      const recentActivity = getRecentActivityTimeline(30);

      const response: InsightsResponse = {
        forgottenTabs,
        topDomainsByTime: topDomains,
        recentActivityTimeline: recentActivity
      };

      res.json(response);
    } catch (error) {
      console.error('Error getting insights:', error);
      res.status(500).json({ error: 'Failed to get insights' });
    }
  });

  // Generate AI advice
  app.post('/api/advice', async (req, res) => {
    try {
      const metrics = computeTabMetrics();
      const forgottenTabs = identifyForgottenTabs(metrics).slice(0, 10);
      const topDomains = getTopDomainsByTime(metrics);
      const recentActivity = getRecentActivityTimeline(15);

      const situationReport = {
        forgottenTabs: forgottenTabs.map(tab => ({
          title: tab.title,
          domain: tab.domain,
          openAgeHours: Math.round(tab.openAgeHours),
          lastActiveHours: Math.round(tab.lastActiveHours),
          totalFocusSeconds: Math.round(tab.totalFocusSeconds),
          evidence: tab.evidence
        })),
        topDomains: topDomains.slice(0, 5),
        recentActivity: recentActivity.slice(0, 20)
      };

      const advice = await generateAdvice(situationReport);
      res.json(advice);
    } catch (error) {
      console.error('Error generating advice:', error);
      res.status(500).json({ error: 'Failed to generate advice' });
    }
  });

  // Snooze a tab
  app.post('/api/tabs/:tabId/snooze', (req, res) => {
    try {
      const tabId = parseInt(req.params.tabId);
      const hours = parseInt(req.body.hours || '24');
      const snoozedUntil = Date.now() + (hours * 60 * 60 * 1000);

      const db = getDatabase();
      db.prepare(`
        UPDATE tabs 
        SET snoozed_until = ?
        WHERE tab_id = ?
      `).run(snoozedUntil, tabId);

      res.json({ success: true, snoozedUntil });
    } catch (error) {
      console.error('Error snoozing tab:', error);
      res.status(500).json({ error: 'Failed to snooze tab' });
    }
  });

  // Mark tab for closing (MVP - just updates DB)
  app.post('/api/tabs/:tabId/close', (req, res) => {
    try {
      const tabId = parseInt(req.params.tabId);
      const db = getDatabase();
      
      db.prepare(`
        UPDATE tabs 
        SET is_open = 0, last_seen_ts = ?
        WHERE tab_id = ?
      `).run(Date.now(), tabId);

      res.json({ success: true });
    } catch (error) {
      console.error('Error closing tab:', error);
      res.status(500).json({ error: 'Failed to close tab' });
    }
  });
}


