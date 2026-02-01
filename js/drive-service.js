/**
 * Google Drive Service - OAuth2 Flow
 * 3S LAW - Digital Library
 */

class DriveService {
    constructor() {
        this.clientId = null;
        this.folderId = null;
        this.accessToken = null;
        this.tokenClient = null;
    }

    async init(dbService) {
        this.dbService = dbService;
        this.clientId = await dbService.getSetting('drive_client_id');
        this.folderId = await dbService.getSetting('drive_folder_id');
        this.accessToken = await dbService.getSetting('drive_access_token');
        
        // Load Google Identity Services if client ID exists
        if (this.clientId) {
            await this.loadGoogleIdentityServices();
        }
    }

    async loadGoogleIdentityServices() {
        return new Promise((resolve, reject) => {
            if (window.google?.accounts?.oauth2) {
                resolve();
                return;
            }
            
            const script = document.createElement('script');
            script.src = 'https://accounts.google.com/gsi/client';
            script.onload = () => {
                this.initTokenClient();
                resolve();
            };
            script.onerror = reject;
            document.head.appendChild(script);
        });
    }

    initTokenClient() {
        if (!this.clientId || !window.google?.accounts?.oauth2) return;
        
        this.tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: this.clientId,
            scope: 'https://www.googleapis.com/auth/drive.file',
            callback: (response) => {
                if (response.access_token) {
                    this.accessToken = response.access_token;
                    this.dbService.setSetting('drive_access_token', response.access_token);
                }
            }
        });
    }

    async setConfig(clientId, folderId) {
        this.clientId = clientId;
        this.folderId = folderId;
        
        await this.dbService.setSetting('drive_client_id', clientId);
        await this.dbService.setSetting('drive_folder_id', folderId);
        
        await this.loadGoogleIdentityServices();
    }

    async authenticate() {
        if (!this.tokenClient) {
            await this.loadGoogleIdentityServices();
            this.initTokenClient();
        }
        
        return new Promise((resolve, reject) => {
            this.tokenClient.callback = (response) => {
                if (response.error) {
                    reject(new Error(response.error));
                    return;
                }
                this.accessToken = response.access_token;
                this.dbService.setSetting('drive_access_token', response.access_token);
                resolve(response.access_token);
            };
            this.tokenClient.requestAccessToken({ prompt: 'consent' });
        });
    }

    async uploadFile(file, metadata = {}) {
        if (!this.accessToken) {
            await this.authenticate();
        }

        if (!this.folderId) {
            throw new Error('Folder ID chưa được cấu hình');
        }

        const fileMetadata = {
            name: file.name,
            parents: [this.folderId],
            ...metadata
        };

        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(fileMetadata)], { type: 'application/json' }));
        form.append('file', file);

        const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${this.accessToken}` },
            body: form
        });

        if (response.status === 401) {
            // Token expired, re-authenticate
            await this.authenticate();
            return this.uploadFile(file, metadata);
        }

        if (!response.ok) {
            const error = await response.json();
            throw new Error('Upload thất bại: ' + (error.error?.message || JSON.stringify(error)));
        }

        const data = await response.json();
        
        await this.makePublic(data.id);
        
        return {
            fileId: data.id,
            fileName: data.name,
            downloadUrl: `https://drive.google.com/uc?export=download&id=${data.id}`,
            viewUrl: `https://drive.google.com/file/d/${data.id}/view`
        };
    }

    async makePublic(fileId) {
        try {
            await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}/permissions`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ role: 'reader', type: 'anyone' })
            });
        } catch (e) {
            console.warn('Không thể public file:', e);
        }
    }

    async deleteFile(fileId) {
        if (!this.accessToken) return;
        try {
            await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${this.accessToken}` }
            });
        } catch (e) {
            console.warn('Không thể xóa file:', e);
        }
    }

    isConfigured() {
        return !!(this.clientId && this.folderId);
    }
    
    isAuthenticated() {
        return !!this.accessToken;
    }
}

const driveService = new DriveService();
