import { toLocalDateString } from "@/domain/calendar-date";
import { isOpenStatus } from "@/domain/task-rules";
import type { Project } from "@/domain/types";
import { NotFoundError } from "@/infrastructure/errors";
import type { DataStore } from "../storage/data-store";
import type { NexdoDocument } from "../storage/document";

export const MAX_PROJECT_NAME = 120;

export interface ProjectInput {
  name: string;
  description: string | null;
  color: string;
  icon: string;
}

export interface ProjectProgress {
  projectId: string;
  total: number;
  completed: number;
  open: number;
  overdue: number;
}

const COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;
const ICON_PATTERN = /^[a-z][a-z-]{0,39}$/;

export function validateProjectInput(input: ProjectInput): ProjectInput {
  const name = input.name.trim();
  if (name.length === 0) throw new RangeError("A project needs a name.");
  if (name.length > MAX_PROJECT_NAME) {
    throw new RangeError(`Project names must be ${MAX_PROJECT_NAME} characters or fewer.`);
  }
  const description = input.description?.trim() ? input.description.trim() : null;
  if (description !== null && description.length > 2000) {
    throw new RangeError("Project descriptions must be 2000 characters or fewer.");
  }
  if (!COLOR_PATTERN.test(input.color)) throw new RangeError("Choose a valid project color.");
  if (!ICON_PATTERN.test(input.icon)) throw new RangeError("Choose a valid project icon.");
  return { name, description, color: input.color, icon: input.icon };
}

export class ProjectRepository {
  constructor(
    private readonly store: DataStore,
    private readonly now: () => Date = () => new Date(),
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  list(includeArchived = false): Promise<Project[]> {
    return Promise.resolve(
      this.store.read((doc) =>
        doc.projects
          .filter((p) => includeArchived || !p.archived)
          .sort(
            (a, b) =>
              Number(a.archived) - Number(b.archived) ||
              a.sortOrder - b.sortOrder ||
              a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
          )
          .map((p) => ({ ...p })),
      ),
    );
  }

  get(id: string): Promise<Project> {
    return Promise.resolve(this.store.read((doc) => ({ ...requireProject(doc, id) })));
  }

  async create(input: ProjectInput): Promise<Project> {
    const v = validateProjectInput(input);
    const project = await this.store.mutate((doc) => {
      const stamp = this.now().toISOString();
      const created: Project = {
        id: this.newId(),
        ...v,
        archived: false,
        sortOrder: doc.projects.reduce((max, p) => Math.max(max, p.sortOrder), -1) + 1,
        createdAt: stamp,
        updatedAt: stamp,
      };
      doc.projects.push(created);
      return created;
    });
    return { ...project };
  }

  async update(id: string, input: ProjectInput): Promise<Project> {
    const v = validateProjectInput(input);
    const project = await this.store.mutate((doc) => {
      const p = requireProject(doc, id);
      Object.assign(p, v, { updatedAt: this.now().toISOString() });
      return p;
    });
    return { ...project };
  }

  async setArchived(id: string, archived: boolean): Promise<void> {
    await this.store.mutate((doc) => {
      const p = requireProject(doc, id);
      p.archived = archived;
      p.updatedAt = this.now().toISOString();
    });
  }

  /**
   * Deleting a project never deletes its tasks. Policy: tasks move to the Inbox, and their
   * status, dates, subtasks and history are kept.
   */
  async delete(id: string): Promise<void> {
    await this.store.mutate((doc) => {
      const stamp = this.now().toISOString();
      for (const t of doc.tasks) {
        if (t.projectId === id) {
          t.projectId = null;
          t.updatedAt = stamp;
        }
      }
      doc.projects = doc.projects.filter((p) => p.id !== id);
    });
  }

  async reorder(ids: readonly string[]): Promise<void> {
    await this.store.mutate((doc) => {
      ids.forEach((id, index) => {
        const p = doc.projects.find((x) => x.id === id);
        if (p) p.sortOrder = index;
      });
    });
  }

  /** Per-project counts. Cancelled tasks are left out; only projects with tasks are listed. */
  progress(): Promise<ProjectProgress[]> {
    const today = toLocalDateString(this.now());
    return Promise.resolve(
      this.store.read((doc) => {
        const byProject = new Map<string, ProjectProgress>();
        for (const t of doc.tasks) {
          if (t.projectId === null || t.status === "cancelled") continue;
          const row = byProject.get(t.projectId) ?? {
            projectId: t.projectId,
            total: 0,
            completed: 0,
            open: 0,
            overdue: 0,
          };
          row.total += 1;
          if (t.status === "completed") row.completed += 1;
          if (isOpenStatus(t.status)) {
            row.open += 1;
            if (t.dueDate !== null && t.dueDate < today) row.overdue += 1;
          }
          byProject.set(t.projectId, row);
        }
        return [...byProject.values()];
      }),
    );
  }
}

function requireProject(doc: Readonly<NexdoDocument>, id: string): Project {
  const p = doc.projects.find((x) => x.id === id);
  if (!p) throw new NotFoundError(`Project ${id} does not exist.`);
  return p;
}
