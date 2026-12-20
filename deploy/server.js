// Lista de tareas: API REST + página estática. Solo depende del driver de MongoDB.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');

const MONGO_URL = process.env.MONGO_URL || 'mongodb://mongodb:27017';
const PORT = process.env.PORT || 8080;
const INDEX = fs.readFileSync(path.join(__dirname, 'index.html'));

const client = new MongoClient(MONGO_URL, { serverSelectionTimeoutMS: 3000 });
let tasks;

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = (req) =>
  new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}')); } catch { resolve({}); }
    });
  });
const out = (t) => ({ id: t._id, title: t.title, done: !!t.done });

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const m = url.pathname.match(/^\/api\/todos(?:\/([a-f0-9]{24}))?$/);

    if (url.pathname === '/healthz') return send(res, 200, 'ok', 'text/plain');
    if (url.pathname === '/readyz') {
      await client.db('todo').command({ ping: 1 });
      return send(res, 200, 'ok', 'text/plain');
    }
    if (m && req.method === 'GET' && !m[1]) {
      const list = await tasks.find().sort({ _id: 1 }).toArray();
      return send(res, 200, { pod: process.env.HOSTNAME, items: list.map(out) });
    }
    if (m && req.method === 'POST' && !m[1]) {
      const { title } = await readBody(req);
      if (!title || !String(title).trim()) return send(res, 400, { error: 'title obligatorio' });
      const doc = { title: String(title).trim().slice(0, 200), done: false };
      const r = await tasks.insertOne(doc);
      return send(res, 201, out({ ...doc, _id: r.insertedId }));
    }
    if (m && m[1] && req.method === 'PUT') {
      const { done } = await readBody(req);
      await tasks.updateOne({ _id: new ObjectId(m[1]) }, { $set: { done: !!done } });
      return send(res, 200, { ok: true });
    }
    if (m && m[1] && req.method === 'DELETE') {
      await tasks.deleteOne({ _id: new ObjectId(m[1]) });
      return send(res, 200, { ok: true });
    }
    if (url.pathname === '/') return send(res, 200, INDEX, 'text/html; charset=utf-8');
    send(res, 404, { error: 'no encontrado' });
  } catch (e) {
    console.error(e.message);
    send(res, 500, { error: e.message });
  }
});

(async () => {
  // Reintenta hasta que MongoDB esté listo (arranque en paralelo con la base de datos)
  for (;;) {
    try {
      await client.connect();
      tasks = client.db('todo').collection('tasks');
      break;
    } catch (e) {
      console.error('esperando a MongoDB:', e.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  server.listen(PORT, () => console.log('todo escuchando en', PORT));
})();
