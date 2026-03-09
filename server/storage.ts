import { type User, type InsertUser, type Member, members } from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { desc, eq } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  upsertMember(member: Partial<Member> & { id: string }): Promise<Member>;
  getRankings(limit: number): Promise<Member[]>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;

  constructor() {
    this.users = new Map();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async upsertMember(member: Partial<Member> & { id: string }): Promise<Member> {
    try {
      const existing = await db.select().from(members).where(eq(members.id, member.id)).limit(1);

      if (existing.length > 0) {
        const updateData: Record<string, any> = {};
        if (member.nickname !== undefined) updateData.nickname = member.nickname;
        if (member.realName !== undefined) updateData.realName = member.realName;
        if (member.groupName !== undefined) updateData.groupName = member.groupName;
        if (member.profileImage !== undefined) updateData.profileImage = member.profileImage;
        if (member.totalPoints !== undefined) updateData.totalPoints = member.totalPoints;
        if (member.completedWeeks !== undefined) updateData.completedWeeks = member.completedWeeks;
        if (member.streak !== undefined) updateData.streak = member.streak;
        updateData.updatedAt = new Date();

        const [updated] = await db.update(members).set(updateData).where(eq(members.id, member.id)).returning();
        this.rankingsCache = null;
        return updated;
      } else {
        const [inserted] = await db.insert(members).values({
          id: member.id,
          nickname: member.nickname || '',
          realName: member.realName || '',
          groupName: member.groupName || '',
          profileImage: member.profileImage || null,
          totalPoints: member.totalPoints || 0,
          completedWeeks: member.completedWeeks || 0,
          streak: member.streak || 0,
          updatedAt: new Date(),
        }).returning();
        this.rankingsCache = null;
        return inserted;
      }
    } catch (error) {
      console.error("upsertMember error:", error);
      throw error;
    }
  }

  private rankingsCache: { data: Member[]; timestamp: number } | null = null;
  private readonly RANKINGS_CACHE_TTL = 30_000;

  async getRankings(limit: number = 50): Promise<Member[]> {
    try {
      const now = Date.now();
      if (this.rankingsCache && (now - this.rankingsCache.timestamp) < this.RANKINGS_CACHE_TTL) {
        return this.rankingsCache.data.slice(0, limit);
      }
      const results = await db.select().from(members)
        .orderBy(desc(members.totalPoints))
        .limit(limit);
      this.rankingsCache = { data: results, timestamp: now };
      return results;
    } catch (error) {
      console.error("getRankings error:", error);
      return [];
    }
  }
}

export const storage = new MemStorage();
