import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from '@tekojs/core';
import { renderAst } from '@tekojs/compiler';

export interface TekoRendererOptions {
  viewsPath: string;
}

export class TekoRenderer {
  private cache = new Map<string, string>();

  constructor(private options: TekoRendererOptions) {}

  private async loadTemplate(relativePath: string): Promise<string> {
    const fullPath = join(this.options.viewsPath, relativePath);

    if (this.cache.has(fullPath)) {
      return this.cache.get(fullPath)!;
    }

    const source = await readFile(fullPath, 'utf8');
    this.cache.set(fullPath, source);
    return source;
  }

  private componentPath(name: string): string {
    return `components/${name.replaceAll('.', '/')}.teko`;
  }

  async render(
    relativePath: string,
    state: Record<string, unknown> = {},
    slots: Record<string, string> = {}
  ): Promise<string> {
    const source = await this.loadTemplate(relativePath);
    const ast = parse(source);

    return renderAst(ast, state, {
      resolveComponent: async (name) => {
        try {
          return await this.loadTemplate(this.componentPath(name));
        } catch {
          return null;
        }
      },
      renderTemplate: async (componentSource, componentState, componentSlots) => {
        const componentAst = parse(componentSource);
        return renderAst(componentAst, componentState, {
          resolveComponent: async (name) => {
            try {
              return await this.loadTemplate(this.componentPath(name));
            } catch {
              return null;
            }
          },
          renderTemplate: async (nestedSource, nestedState, nestedSlots) => {
            const nestedAst = parse(nestedSource);
            return renderAst(nestedAst, nestedState, {}, nestedSlots);
          },
        }, componentSlots);
      },
    }, slots);
  }

  clearCache(): void {
    this.cache.clear();
  }
}
