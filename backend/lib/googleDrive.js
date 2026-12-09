const { google } = require('googleapis');
const stream = require('stream');
const supabase = require('../db');

const STRUCTURED_AUTO_FOLDERS = {
  events: 'Events',
  galleries: 'Galleries',
  songs: 'Songs',
  teaching: 'Teaching',
};

function getDriveService() {
  try {
    if (
      process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN
    ) {
      const auth = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET
      );
      auth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
      return google.drive({ version: 'v3', auth });
    }

    if (process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY) {
      const auth = new google.auth.GoogleAuth({
        credentials: {
          client_email: process.env.GOOGLE_CLIENT_EMAIL,
          private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        },
        scopes: ['https://www.googleapis.com/auth/drive'],
      });
      return google.drive({ version: 'v3', auth });
    }

    return null;
  } catch (err) {
    console.error('Failed to init Drive Auth:', err);
    return null;
  }
}

async function getOrCreateSubfolder(drive, parentFolderId, subfolderName) {
  const safeName = String(subfolderName || '').replace(/[\/\\:*?"<>|]/g, '_').trim() || 'Untitled';

  const checkRes = await drive.files.list({
    q: `'${parentFolderId}' in parents and name='${safeName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: 'files(id, name)',
    spaces: 'drive',
  });

  if (checkRes.data.files && checkRes.data.files.length > 0) {
    return checkRes.data.files[0].id;
  }

  const createRes = await drive.files.create({
    requestBody: {
      name: safeName,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentFolderId],
    },
    fields: 'id',
  });
  return createRes.data.id;
}

async function resolveTargetFolder(drive, { folder, songTitle, newsTitle } = {}) {
  const rootFolder = process.env.GOOGLE_DRIVE_HOME_FOLDER_ID || process.env.GOOGLE_DRIVE_FOLDER_ID;
  const key = String(folder || '').toLowerCase().trim();

  if (key === 'profile') {
    if (!process.env.GOOGLE_DRIVE_PROFILE_FOLDER_ID) {
      throw new Error('Google Drive Profile Folder is not configured.');
    }
    return process.env.GOOGLE_DRIVE_PROFILE_FOLDER_ID;
  }

  if (key === 'song') {
    if (!process.env.GOOGLE_DRIVE_SONG_FOLDER_ID) {
      throw new Error('Google Drive Song Folder is not configured.');
    }
    return getOrCreateSubfolder(drive, process.env.GOOGLE_DRIVE_SONG_FOLDER_ID, songTitle || 'Untitled');
  }

  if (key === 'news') {
    if (!process.env.GOOGLE_DRIVE_NEWS_FOLDER_ID) {
      throw new Error('Google Drive News Folder is not configured.');
    }
    return getOrCreateSubfolder(drive, process.env.GOOGLE_DRIVE_NEWS_FOLDER_ID, newsTitle || 'Untitled');
  }

  if (STRUCTURED_AUTO_FOLDERS[key] && (process.env.GOOGLE_DRIVE_FOLDER_ID || rootFolder)) {
    const parentId = process.env.GOOGLE_DRIVE_FOLDER_ID || rootFolder;
    return getOrCreateSubfolder(drive, parentId, STRUCTURED_AUTO_FOLDERS[key]);
  }

  return rootFolder;
}

async function uploadBufferToDrive(drive, { buffer, filename, contentType, parentFolderId }) {
  const fileMetadata = {
    name: filename,
    parents: [parentFolderId],
  };
  const media = {
    mimeType: contentType,
    body: stream.Readable.from(buffer),
  };

  const uploadedFile = await drive.files.create({
    requestBody: fileMetadata,
    media,
    fields: 'id, createdTime',
    supportsAllDrives: true,
    enforceSingleParent: true,
    ignoreDefaultVisibility: true,
  });

  await drive.permissions.create({
    fileId: uploadedFile.data.id,
    requestBody: {
      role: 'reader',
      type: 'anyone',
    },
    supportsAllDrives: true,
  });

  return uploadedFile.data;
}

function isMissingMediaAssetsTable(error) {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /media_assets/i.test(error.message || '')
  );
}

async function recordMediaAsset({ drive_file_id, album_id = null, mime_type = null, title = null }) {
  if (!drive_file_id) return null;
  try {
    const { data, error } = await supabase
      .from('media_assets')
      .insert([
        {
          drive_file_id,
          album_id: album_id || null,
          mime_type,
          title,
          created_at: new Date().toISOString(),
        },
      ])
      .select()
      .single();

    if (error) {
      if (isMissingMediaAssetsTable(error)) return null;
      console.warn('media_assets insert warning:', error.message);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

async function listMediaAssetsByAlbum(albumId, { ascending = false } = {}) {
  if (!albumId) return null;
  try {
    const { data, error } = await supabase
      .from('media_assets')
      .select('drive_file_id, album_id, mime_type, title, created_at')
      .eq('album_id', albumId)
      .order('created_at', { ascending });

    if (error) {
      if (isMissingMediaAssetsTable(error)) return null;
      return null;
    }
    return Array.isArray(data) && data.length > 0 ? data : null;
  } catch {
    return null;
  }
}

async function deleteMediaAssetByDriveId(driveFileId) {
  if (!driveFileId) return;
  try {
    const { error } = await supabase
      .from('media_assets')
      .delete()
      .eq('drive_file_id', driveFileId);
    if (error && !isMissingMediaAssetsTable(error)) {
      console.warn('media_assets delete warning:', error.message);
    }
  } catch {
    // ignore fallback errors
  }
}

module.exports = {
  STRUCTURED_AUTO_FOLDERS,
  getDriveService,
  getOrCreateSubfolder,
  resolveTargetFolder,
  uploadBufferToDrive,
  recordMediaAsset,
  listMediaAssetsByAlbum,
  deleteMediaAssetByDriveId,
};
