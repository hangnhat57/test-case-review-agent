// src/project/project-manager.ts
// Manage projects and their remote repos

import * as fs from 'fs';
import * as path from 'path';
import { Project, ProjectRepo } from '../types/index.js';

export class ProjectManager {
  private storagePath: string;
  private projectsFile: string;
  private projects: Map<string, Project> = new Map();

  constructor(storagePath: string = './memory') {
    this.storagePath = storagePath;
    this.projectsFile = path.join(storagePath, 'projects.json');
    this.load();
  }

  private load(): void {
    try {
      if (fs.existsSync(this.projectsFile)) {
        const data = JSON.parse(fs.readFileSync(this.projectsFile, 'utf-8'));
        for (const p of data.projects || []) {
          this.projects.set(p.id, {
            ...p,
            createdAt: new Date(p.createdAt),
            updatedAt: new Date(p.updatedAt),
          });
        }
      }
    } catch {
      // Start fresh
    }
  }

  private save(): void {
    const dir = path.dirname(this.projectsFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.projectsFile, JSON.stringify({
      projects: Array.from(this.projects.values()),
    }, null, 2));
  }

  // ==================== CRUD ====================

  createProject(name: string, description?: string): Project {
    const id = name.toLowerCase().replace(/[^a-z0-9]/g, '-');
    
    if (this.projects.has(id)) {
      throw new Error(`Project "${name}" already exists`);
    }

    const project: Project = {
      id,
      name,
      description,
      repos: [],
      tags: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.projects.set(id, project);
    this.save();

    // Create project directory
    const projectDir = path.join(this.storagePath, 'projects', id);
    if (!fs.existsSync(projectDir)) {
      fs.mkdirSync(projectDir, { recursive: true });
    }

    return project;
  }

  getProject(idOrName: string): Project | undefined {
    const id = idOrName.toLowerCase().replace(/[^a-z0-9]/g, '-');
    return this.projects.get(id);
  }

  listProjects(): Project[] {
    return Array.from(this.projects.values());
  }

  deleteProject(idOrName: string): boolean {
    const id = idOrName.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const deleted = this.projects.delete(id);
    if (deleted) {
      this.save();
      // Optionally delete project directory
    }
    return deleted;
  }

  // ==================== REPOS ====================

  addRepo(
    projectId: string,
    repoUrl: string,
    options: { branch?: string; paths?: string[]; exclude?: string[] } = {}
  ): ProjectRepo {
    const project = this.getProject(projectId);
    if (!project) {
      throw new Error(`Project "${projectId}" not found`);
    }

    // Check if repo already exists
    const existing = project.repos.find(r => r.url === repoUrl);
    if (existing) {
      throw new Error(`Repo "${repoUrl}" already added to project`);
    }

    const repo: ProjectRepo = {
      url: repoUrl,
      branch: options.branch || 'main',
      paths: options.paths || ['src/', 'lib/', 'app/'],
      exclude: options.exclude || ['node_modules/', 'dist/', '__pycache__/', '.git/'],
    };

    project.repos.push(repo);
    project.updatedAt = new Date();
    this.save();

    return repo;
  }

  removeRepo(projectId: string, repoUrl: string): boolean {
    const project = this.getProject(projectId);
    if (!project) return false;

    const idx = project.repos.findIndex(r => r.url === repoUrl);
    if (idx === -1) return false;

    project.repos.splice(idx, 1);
    project.updatedAt = new Date();
    this.save();
    return true;
  }

  updateRepoSynced(projectId: string, repoUrl: string): void {
    const project = this.getProject(projectId);
    if (!project) return;

    const repo = project.repos.find(r => r.url === repoUrl);
    if (repo) {
      repo.lastSynced = new Date();
      project.updatedAt = new Date();
      this.save();
    }
  }

  // ==================== TAGS ====================

  addTag(projectId: string, tag: string): void {
    const project = this.getProject(projectId);
    if (!project) return;

    if (!project.tags.includes(tag)) {
      project.tags.push(tag);
      project.updatedAt = new Date();
      this.save();
    }
  }

  // ==================== PATHS ====================

  getProjectDir(projectId: string): string {
    return path.join(this.storagePath, 'projects', projectId);
  }

  getRepoDir(projectId: string, repoUrl: string): string {
    const repoName = this.repoUrlToName(repoUrl);
    return path.join(this.getProjectDir(projectId), 'repos', repoName);
  }

  getKnowledgeFile(projectId: string): string {
    return path.join(this.getProjectDir(projectId), 'knowledge.json');
  }

  private repoUrlToName(url: string): string {
    // https://github.com/user/repo.git -> user-repo
    // git@github.com:user/repo.git -> user-repo
    return url
      .replace(/^https?:\/\//, '')
      .replace(/^git@/, '')
      .replace(/\.git$/, '')
      .replace(/[/:]/g, '-')
      .replace(/github\.com-?/, '');
  }
}
