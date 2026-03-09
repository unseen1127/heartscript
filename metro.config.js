const { getDefaultConfig } = require("expo/metro-config");
const { Pool } = require("pg");

const config = getDefaultConfig(__dirname);

let pool;
function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      idleTimeoutMillis: 30000,
    });
  }
  return pool;
}

function parseBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString()));
      } catch {
        resolve({});
      }
    });
  });
}

async function handleGetRankings(res) {
  try {
    const result = await getPool().query(
      "SELECT * FROM members ORDER BY total_points DESC LIMIT 50"
    );
    const rankings = result.rows.map((r) => ({
      id: r.id,
      nickname: r.nickname,
      realName: r.real_name,
      groupName: r.group_name,
      profileImage: r.profile_image,
      totalPoints: r.total_points,
      completedWeeks: r.completed_weeks,
      streak: r.streak,
      updatedAt: r.updated_at,
    }));
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ rankings }));
  } catch (e) {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: e.message }));
  }
}

async function handleMemberSync(req, res) {
  try {
    const body = await parseBody(req);
    if (!body.id) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Member ID is required" }));
      return;
    }

    const p = getPool();
    const existing = await p.query("SELECT id FROM members WHERE id = $1", [body.id]);

    let member;
    if (existing.rows.length > 0) {
      const hasProfileImage = body.profileImage !== undefined && body.profileImage !== null;
      const result = await p.query(
        `UPDATE members SET nickname = COALESCE($2, nickname), real_name = COALESCE($3, real_name),
         group_name = COALESCE($4, group_name),
         profile_image = CASE WHEN $9::boolean THEN $5 ELSE profile_image END,
         total_points = COALESCE($6, total_points), completed_weeks = COALESCE($7, completed_weeks),
         streak = COALESCE($8, streak), updated_at = NOW() WHERE id = $1 RETURNING *`,
        [body.id, body.nickname, body.realName, body.groupName,
         body.profileImage || null,
         body.totalPoints, body.completedWeeks, body.streak, hasProfileImage]
      );
      member = result.rows[0];
    } else {
      const result = await p.query(
        `INSERT INTO members (id, nickname, real_name, group_name, profile_image, total_points, completed_weeks, streak, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW()) RETURNING *`,
        [body.id, body.nickname || "", body.realName || "", body.groupName || "",
         body.profileImage || null, body.totalPoints || 0, body.completedWeeks || 0, body.streak || 0]
      );
      member = result.rows[0];
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ success: true, member }));
  } catch (e) {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: e.message }));
  }
}

config.server = config.server || {};
config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    if (req.url === "/api/rankings" && req.method === "GET") {
      handleGetRankings(res);
      return;
    }
    if (req.url === "/api/members/sync" && req.method === "POST") {
      handleMemberSync(req, res);
      return;
    }
    return middleware(req, res, next);
  };
};

module.exports = config;
