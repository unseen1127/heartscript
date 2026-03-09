import type { Express } from "express";
import { createServer, type Server } from "node:http";
import express from "express";
import { storage } from "./storage";

export async function registerRoutes(app: Express): Promise<Server> {
  app.post("/api/members/sync", async (req, res) => {
    try {
      const { id, nickname, realName, groupName, profileImage, totalPoints, completedWeeks, streak } = req.body;
      if (!id) {
        return res.status(400).json({ error: "Member ID is required" });
      }

      const member = await storage.upsertMember({
        id,
        nickname,
        realName,
        groupName,
        profileImage,
        totalPoints,
        completedWeeks,
        streak,
      });

      res.json({ success: true, member });
    } catch (error: any) {
      console.error("Member sync error:", error?.message || error);
      res.status(500).json({ error: `Sync failed: ${error?.message || 'Unknown error'}` });
    }
  });

  app.get("/api/members/export", async (_req, res) => {
    try {
      const allMembers = await storage.getRankings(10000);
      const BOM = '\uFEFF';
      const header = '이름,소속,총점수,완료주차,연속학습,최근업데이트';
      const rows = allMembers.map(m => {
        const name = (m.realName || m.nickname || '').replace(/,/g, ' ');
        const group = (m.groupName || '').replace(/,/g, ' ');
        const updated = m.updatedAt ? new Date(m.updatedAt).toLocaleDateString('ko-KR') : '';
        return `${name},${group},${m.totalPoints || 0},${m.completedWeeks || 0},${m.streak || 0},${updated}`;
      });
      const csv = BOM + header + '\n' + rows.join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename=members.csv');
      res.send(csv);
    } catch (error: any) {
      res.status(500).json({ error: `Export failed: ${error?.message || 'Unknown error'}` });
    }
  });

  app.get("/api/rankings", async (_req, res) => {
    try {
      const rankings = await storage.getRankings(50);
      res.json({ rankings });
    } catch (error: any) {
      console.error("Rankings error:", error?.message || error);
      res.status(500).json({ error: `Rankings failed: ${error?.message || 'Unknown error'}` });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
