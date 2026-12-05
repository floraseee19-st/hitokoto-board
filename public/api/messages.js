import { neon } from "@neondatabase/serverless";

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...headers,
    },
  });
}

export default {
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "POST") {
      return json(
        { error: "GET または POST を使用してください。" },
        405,
        { Allow: "GET, POST" }
      );
    }

    if (!process.env.DATABASE_URL) {
      return json({ error: "データベースが設定されていません。" }, 500);
    }

    try {
      const sql = neon(process.env.DATABASE_URL);

      if (request.method === "GET") {
        const rows = await sql`
          SELECT id, nickname, body, created_at AS "createdAt"
          FROM messages
          ORDER BY created_at DESC, id DESC
          LIMIT 50
        `;
        return json(rows);
      }

      let input;
      try {
        input = await request.json();
      } catch {
        return json({ error: "有効なJSONを送信してください。" }, 400);
      }

      if (
        input === null ||
        typeof input !== "object" ||
        Array.isArray(input) ||
        typeof input.nickname !== "string" ||
        typeof input.body !== "string"
      ) {
        return json({ error: "nicknameとbodyには文字列を指定してください。" }, 400);
      }

      const nickname = input.nickname.trim();
      const body = input.body.trim();

      if (
        nickname.length < 1 ||
        nickname.length > 20 ||
        body.length < 1 ||
        body.length > 140
      ) {
        return json(
          { error: "ニックネームは1〜20文字、ひとことは1〜140文字で入力してください。" },
          400
        );
      }

      const rows = await sql`
        INSERT INTO messages (nickname, body)
        VALUES (${nickname}, ${body})
        RETURNING id, nickname, body, created_at AS "createdAt"
      `;
      return json(rows[0], 201);
    } catch (error) {
      console.error("messages API error:", error);
      return json({ error: "データベースの処理に失敗しました。" }, 500);
    }
  },
};
