const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { Readable } = require('node:stream');
const swc = require('next/dist/build/swc');

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://example.supabase.co';
process.env.SUPABASE_KEY = process.env.SUPABASE_KEY || 'test-anon-key';

const db = require('../db');
const googleDrive = require('../lib/googleDrive');

function loadApiRoute(relPath) {
  const absPath = path.resolve(__dirname, relPath);
  const source = fs.readFileSync(absPath, 'utf8');
  const { code } = swc.transformSync(source, {
    filename: absPath,
    module: { type: 'commonjs' },
    jsc: { parser: { syntax: 'ecmascript' }, target: 'es2020' },
  });
  const mod = new Module(absPath);
  mod.filename = absPath;
  mod.paths = Module._nodeModulePaths(path.dirname(absPath));
  mod._compile(code, absPath);
  return mod.exports.default || mod.exports;
}

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    send(payload) {
      this.body = payload;
      return this;
    },
    write() {},
    end() {},
    on() {
      return this;
    },
    once() {
      return this;
    },
    emit() {},
    removeListener() {},
  };
  return res;
}

test('resolveTargetFolder maps structured auto-folders (Events, Galleries, Songs, Teaching)', async () => {
  process.env.GOOGLE_DRIVE_FOLDER_ID = 'root-folder-1';
  const createdFolders = [];

  const mockDrive = {
    files: {
      list: async () => ({ data: { files: [] } }),
      create: async ({ requestBody }) => {
        createdFolders.push(requestBody);
        return { data: { id: `folder-${requestBody.name}` } };
      },
    },
  };

  assert.equal(googleDrive.STRUCTURED_AUTO_FOLDERS.events, 'Events');
  assert.equal(googleDrive.STRUCTURED_AUTO_FOLDERS.galleries, 'Galleries');
  assert.equal(googleDrive.STRUCTURED_AUTO_FOLDERS.songs, 'Songs');
  assert.equal(googleDrive.STRUCTURED_AUTO_FOLDERS.teaching, 'Teaching');

  const eventsFolderId = await googleDrive.resolveTargetFolder(mockDrive, { folder: 'events' });
  const teachingFolderId = await googleDrive.resolveTargetFolder(mockDrive, { folder: 'teaching' });

  assert.equal(eventsFolderId, 'folder-Events');
  assert.equal(teachingFolderId, 'folder-Teaching');
  assert.equal(createdFolders[0].parents[0], 'root-folder-1');
});

test('GET /api/image sets immutable Cache-Control and ETag headers', async () => {
  const originalGetDrive = googleDrive.getDriveService;
  googleDrive.getDriveService = () => ({
    files: {
      get: async (params) => {
        if (params.alt === 'media') {
          return {
            headers: { 'content-type': 'image/webp' },
            data: Readable.from([Buffer.from('webp-bytes')]),
          };
        }
        return { data: { name: 'photo.webp', mimeType: 'image/webp' } };
      },
    },
  });

  try {
    const imageHandler = loadApiRoute('../pages/api/image.js');
    const res = createMockRes();
    await imageHandler({ method: 'GET', query: { id: 'drive-file-99' } }, res);

    assert.equal(res.headers['Content-Type'], 'image/webp');
    assert.equal(res.headers['Cache-Control'], 'public, max-age=31536000, immutable');
    assert.equal(res.headers['ETag'], '"drive-file-99"');
  } finally {
    googleDrive.getDriveService = originalGetDrive;
  }
});

test('GET /api/gallery uses media_assets index when available and avoids drive.files.list()', async () => {
  let driveListCalled = false;
  const originalGetDrive = googleDrive.getDriveService;
  googleDrive.getDriveService = () => ({
    files: {
      list: async () => {
        driveListCalled = true;
        return { data: { files: [] } };
      },
    },
  });

  db.from = (table) => {
    if (table === 'gallery_albums') {
      return {
        select: () => ({
          order: async () => ({
            data: [{ id: 7, title: 'Youth Camp', drive_folder_id: 'df-7' }],
            error: null,
          }),
        }),
      };
    }
    if (table === 'media_assets') {
      return {
        select: () => ({
          eq: () => ({
            order: async () => ({
              data: [
                {
                  drive_file_id: 'indexed-photo-1',
                  album_id: 7,
                  title: 'camp.jpg',
                  created_at: '2026-12-09T00:00:00.000Z',
                },
              ],
              error: null,
            }),
          }),
        }),
      };
    }
    return {};
  };

  try {
    const galleryHandler = loadApiRoute('../pages/api/gallery/index.js');
    const res = createMockRes();
    await galleryHandler({ method: 'GET', query: { album_id: '7' } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(driveListCalled, false);
    assert.equal(res.body.images.length, 1);
    assert.equal(res.body.images[0].id, 'indexed-photo-1');
  } finally {
    googleDrive.getDriveService = originalGetDrive;
  }
});
