
import { ProjectData, EditorState, Snapshot } from '../types';

class GitStyleVersionControl {
  private snapshots: Map<string, Snapshot[]> = new Map();

  async commit(snapshot: Snapshot) {
    const history = this.snapshots.get(snapshot.projectId) || [];
    history.push(snapshot);
    this.snapshots.set(snapshot.projectId, history);
    
    // In a real app, this would persist to IndexedDB
    const saved = localStorage.getItem('aether_history') || '{}';
    const parsed = JSON.parse(saved);
    parsed[snapshot.projectId] = history;
    localStorage.setItem('aether_history', JSON.stringify(parsed));
  }

  getHistory(projectId: string): Snapshot[] {
    const saved = localStorage.getItem('aether_history') || '{}';
    const parsed = JSON.parse(saved);
    return parsed[projectId] || [];
  }

  async checkout(projectId: string, versionId: string): Promise<ProjectData | null> {
    const history = this.getHistory(projectId);
    const snapshot = history.find(s => s.id === versionId);
    return snapshot ? snapshot.data : null;
  }
}

class AutoSaveSystem {
  private timer: number | null = null;
  private interval: number = 30000; // 30 seconds

  start(projectId: string, saveFn: () => void) {
    this.stop();
    this.timer = window.setInterval(() => {
      console.log(`[AutoSave] Triggering save for project: ${projectId}`);
      saveFn();
    }, this.interval);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export class ProjectManager {
  private projects: Map<string, ProjectData> = new Map();
  public currentProject: ProjectData | null = null;
  private versionControl = new GitStyleVersionControl();
  private autoSave = new AutoSaveSystem();
  private userId: string = 'local-user';

  constructor() {
    this.loadProjectsFromStorage();
  }

  private loadProjectsFromStorage() {
    const saved = localStorage.getItem('aether_projects');
    if (saved) {
      const parsed = JSON.parse(saved);
      Object.keys(parsed).forEach(id => this.projects.set(id, parsed[id]));
    }
  }

  private saveProjectsToStorage() {
    const obj: Record<string, ProjectData> = {};
    this.projects.forEach((v, k) => obj[k] = v);
    localStorage.setItem('aether_projects', JSON.stringify(obj));
  }

  async createProject(name: string, initialState: Partial<EditorState>): Promise<ProjectData> {
    const id = `proj_${Date.now()}`;
    const project: ProjectData = {
      id,
      name,
      created: Date.now(),
      modified: Date.now(),
      version: '1.0.0',
      state: initialState,
      mediaPool: []
    };

    this.projects.set(id, project);
    this.currentProject = project;
    this.saveProjectsToStorage();
    
    return project;
  }

  async saveProject(project: ProjectData): Promise<Snapshot> {
    const snapshot: Snapshot = {
      id: `snap_${Date.now()}`,
      projectId: project.id || 'default',
      timestamp: Date.now(),
      data: JSON.parse(JSON.stringify(project)),
      author: this.userId,
      message: 'Auto-save'
    };

    await this.versionControl.commit(snapshot);

    project.modified = Date.now();
    project.version = this.incrementVersion(project.version);
    
    this.projects.set(project.id!, project);
    this.saveProjectsToStorage();

    return snapshot;
  }

  private incrementVersion(v: string): string {
    const parts = v.split('.').map(Number);
    parts[2]++;
    if (parts[2] > 9) { parts[2] = 0; parts[1]++; }
    if (parts[1] > 9) { parts[1] = 0; parts[0]++; }
    return parts.join('.');
  }

  startAutoSave(projectId: string, saveCallback: () => void) {
    this.autoSave.start(projectId, saveCallback);
  }

  stopAutoSave() {
    this.autoSave.stop();
  }

  getProjects(): ProjectData[] {
    return Array.from(this.projects.values()).sort((a, b) => (b.modified || 0) - (a.modified || 0));
  }

  deleteProject(id: string) {
    this.projects.delete(id);
    if (this.currentProject?.id === id) {
      this.currentProject = null;
    }
    this.saveProjectsToStorage();
  }

  async exportProject(project: ProjectData, format: 'json' | 'xml' | 'edl' = 'json'): Promise<string> {
    const exportData = {
      project,
      exportDate: Date.now(),
      app: 'Aether Pro'
    };

    if (format === 'json') return JSON.stringify(exportData, null, 2);
    
    if (format === 'xml') {
      return `<?xml version="1.0" encoding="UTF-8"?>
<project id="${project.id}" name="${project.name}">
  <version>${project.version}</version>
  <modified>${project.modified}</modified>
</project>`;
    }

    if (format === 'edl') {
      let edl = `TITLE: ${project.name}\nFCM: NON-DROP FRAME\n\n`;
      (project.state.clips || []).forEach((clip, i) => {
        edl += `${(i + 1).toString().padStart(3, '0')}  AX       V     C        00:00:00:00 00:00:01:00 00:00:00:00 00:00:01:00\n`;
        edl += `* FROM CLIP NAME: ${clip.name}\n\n`;
      });
      return edl;
    }

    return JSON.stringify(exportData);
  }

  getHistory(projectId: string) {
    return this.versionControl.getHistory(projectId);
  }
}

export const projectManager = new ProjectManager();
