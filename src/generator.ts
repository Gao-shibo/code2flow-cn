/**
 * Code2Flow CN - Mermaid 图表生成器
 * 生成架构图、调用图、类图、流程图
 */

import * as fs from 'fs';
import * as path from 'path';
import { DiagramOutput, ModuleNode, DiagramType, FuncNode, ClassNode } from './types';

export class DiagramGenerator {
  private modules: ModuleNode[];
  private projectName: string;
  private outputDir: string;

  constructor(modules: ModuleNode[], projectName: string, outputDir: string) {
    this.modules = modules;
    this.projectName = projectName;
    this.outputDir = outputDir;
  }

  generate(types: DiagramType[]): DiagramOutput[] {
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }

    const allTypes: DiagramType[] = types.includes('all')
      ? ['architecture', 'flowchart', 'class', 'callgraph']
      : types;

    return allTypes.map(t => this.generateOne(t));
  }

  private generateOne(type: DiagramType): DiagramOutput {
    switch (type) {
      case 'architecture': return this.genArchitecture();
      case 'flowchart': return this.genFlowchart();
      case 'class': return this.genClassDiagram();
      case 'callgraph': return this.genCallGraph();
      default: return this.genArchitecture();
    }
  }

  /** 架构图：模块依赖关系 */
  private genArchitecture(): DiagramOutput {
    const lines: string[] = [
      '```mermaid',
      'graph LR',
    ];

    const edges = new Set<string>();
    const nodeIds = new Set<string>();

    for (const mod of this.modules) {
      const id = this.sanitize(mod.name);
      nodeIds.add(id);
      lines.push(`  ${id}["${mod.label}<br/>${mod.name}"]`);

      for (const imp of mod.imports) {
        if (imp.target.startsWith('.')) continue;
        const targetId = this.sanitize(imp.target);
        const edge = `${id}-->"|${imp.symbols.slice(0, 3).join(',')}|${targetId}"`;
        if (!edges.has(edge)) {
          edges.add(edge);
          lines.push(`  ${id}-->${targetId}`);
        }
      }
    }

    // Add internal connections
    for (const mod of this.modules) {
      const id = this.sanitize(mod.name);
      for (const imp of mod.imports) {
        if (!imp.target.startsWith('.')) continue;
        const resolved = this.resolveTarget(imp.target, mod.path);
        if (resolved && nodeIds.has(this.sanitize(resolved.name))) {
          const targetId = this.sanitize(resolved.name);
          if (id !== targetId) {
            lines.push(`  ${id}-->${targetId}`);
          }
        }
      }
    }

    lines.push('```');

    return {
      type: 'architecture',
      title: `${this.projectName} 架构图`,
      mermaidCode: lines.join('\n'),
      description: this.describeArchitecture(),
      outputPath: path.join(this.outputDir, '架构图.md'),
    };
  }

  /** 调用关系图：函数调用链 */
  private genCallGraph(): DiagramOutput {
    const lines: string[] = [
      '```mermaid',
      'graph TB',
    ];

    const edges = new Set<string>();
    const allFuncs: FuncNode[] = [];
    for (const mod of this.modules) {
      allFuncs.push(...mod.functions);
    }

    // Group by module
    for (const mod of this.modules) {
      if (mod.functions.length > 0) {
        lines.push(`  subgraph ${this.sanitize('mod_' + mod.name)}["${mod.label}"]`);
        for (const func of mod.functions) {
          const id = this.sanitize('fn_' + mod.name + '_' + func.name);
          lines.push(`    ${id}["${func.label}()"]`);
        }
        lines.push('  end');
      }
    }

    // Call edges
    for (const mod of this.modules) {
      for (const func of mod.functions) {
        const callerId = this.sanitize('fn_' + mod.name + '_' + func.name);
        for (const call of func.calls) {
          const target = allFuncs.find(f => f.name === call);
          if (target && target !== func) {
            const targetMod = this.modules.find(m => m.functions.includes(target))!;
            const targetId = this.sanitize('fn_' + targetMod.name + '_' + target.name);
            if (!edges.has(`${callerId}->${targetId}`)) {
              edges.add(`${callerId}->${targetId}`);
              lines.push(`  ${callerId}-->${targetId}`);
            }
          }
        }
      }
    }

    if (edges.size === 0) {
      lines.push('  A["未检测到函数调用关系"]');
    }

    lines.push('```');

    return {
      type: 'callgraph',
      title: `${this.projectName} 函数调用图`,
      mermaidCode: lines.join('\n'),
      description: '展示函数间的调用关系',
      outputPath: path.join(this.outputDir, '调用关系图.md'),
    };
  }

  /** 类图：继承和方法 */
  private genClassDiagram(): DiagramOutput {
    const lines: string[] = [
      '```mermaid',
      'classDiagram',
    ];

    const allClasses: ClassNode[] = [];
    for (const mod of this.modules) {
      allClasses.push(...mod.classes);
    }

    if (allClasses.length === 0) {
      lines.push('  note "未检测到类定义"');
    } else {
      for (const cls of allClasses) {
        lines.push(`  class ${cls.name}{`);
        lines.push(`    ${cls.label}`);
        for (const prop of cls.properties.slice(0, 5)) {
          lines.push(`    +${prop}`);
        }
        for (const method of cls.methods.slice(0, 5)) {
          lines.push(`    +${method}()`);
        }
        lines.push('  }');

        if (cls.extends) {
          lines.push(`  ${cls.name} --|> ${cls.extends}`);
        }
      }
    }

    lines.push('```');

    return {
      type: 'class',
      title: `${this.projectName} 类图`,
      mermaidCode: lines.join('\n'),
      description: '展示类结构和继承关系',
      outputPath: path.join(this.outputDir, '类图.md'),
    };
  }

  /** 流程图：数据/控制流 */
  private genFlowchart(): DiagramOutput {
    const lines: string[] = [
      '```mermaid',
      'flowchart TD',
    ];

    // Build a high-level flow from module dependencies
    const entryMod = this.modules.find(m =>
      m.name.toLowerCase().includes('main') || m.name.toLowerCase().includes('index') || m.name.toLowerCase().includes('app')
    ) || this.modules[0];

    if (this.modules.length <= 1) {
      lines.push('  A["开始"] --> B["处理"]');
      lines.push('  B --> C["结束"]');
    } else {
      const visited = new Set<string>();
      const queue: ModuleNode[] = [entryMod];

      lines.push(`  Start(["🚀 开始"]) --> ${this.sanitize(entryMod.name)}`);
      lines.push(`  ${this.sanitize(entryMod.name)}["${entryMod.label}"]`);

      let depth = 0;
      while (queue.length > 0 && depth < this.modules.length * 2) {
        const mod = queue.shift()!;
        if (visited.has(mod.path)) continue;
        visited.add(mod.path);

        for (const imp of mod.imports) {
          if (!imp.target.startsWith('.')) {
            // External dependency
            const extName = imp.target.split('/')[0];
            lines.push(`  ${this.sanitize(mod.name)} --> ${this.sanitize('ext_' + extName)}["📦 ${extName}"]`);
          } else {
            const resolved = this.resolveTarget(imp.target, mod.path);
            if (resolved && !visited.has(resolved.path)) {
              queue.push(resolved);
              lines.push(`  ${this.sanitize(mod.name)} --> ${this.sanitize(resolved.name)}["${resolved.label}"]`);
            }
          }
        }
        depth++;
      }

      // End nodes
      const endMods = this.modules.filter(m =>
        m.exports.length > 0 && m.imports.length <= m.exports.length
      );
      if (endMods.length > 0) {
        for (const em of endMods.slice(0, 3)) {
          lines.push(`  ${this.sanitize(em.name)} --> End(["✅ 输出"])`);
        }
      }
    }

    lines.push('```');

    return {
      type: 'flowchart',
      title: `${this.projectName} 流程图`,
      mermaidCode: lines.join('\n'),
      description: '展示数据和控制流程',
      outputPath: path.join(this.outputDir, '流程图.md'),
    };
  }

  /** 写文件并生成索引 */
  writeAll(outputs: DiagramOutput[]): string[] {
    const written: string[] = [];

    for (const out of outputs) {
      const content = this.wrapOutput(out);
      fs.writeFileSync(out.outputPath, content, 'utf-8');
      written.push(out.outputPath);
    }

    // 生成索引
    const indexPath = path.join(this.outputDir, 'README.md');
    fs.writeFileSync(indexPath, this.generateIndex(outputs), 'utf-8');
    written.push(indexPath);

    return written;
  }

  private wrapOutput(out: DiagramOutput): string {
    return [
      `# ${out.title}`,
      '',
      `> ${out.description}`,
      '',
      out.mermaidCode,
      '',
      '---',
      '*由 [Code2Flow CN](https://github.com/Gao-shibo/code2flow-cn) 自动生成*',
    ].join('\n');
  }

  private generateIndex(outputs: DiagramOutput[]): string {
    const lines = [
      `# ${this.projectName} - 可视化文档`,
      '',
      `> 📅 生成时间：${new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}`,
      `> 🤖 由 Code2Flow CN 自动生成`,
      '',
      '---',
      '',
      '## 📊 图表索引',
      '',
      '| 图表 | 类型 | 说明 |',
      '|------|------|------|',
    ];

    for (const out of outputs) {
      const relPath = path.basename(out.outputPath);
      const typeMap: Record<string, string> = {
        architecture: '🏗️ 架构图',
        callgraph: '📞 调用关系图',
        class: '🏛️ 类图',
        flowchart: '🔄 流程图',
      };
      lines.push(`| [${out.title}](${relPath}) | ${typeMap[out.type] || out.type} | ${out.description} |`);
    }

    lines.push('');
    lines.push('## 💡 使用说明');
    lines.push('');
    lines.push('以上图表使用 Mermaid 语法编写，可在以下平台渲染：');
    lines.push('- GitHub / GitLab 原生支持');
    lines.push('- VS Code + Mermaid 插件');
    lines.push('- [Mermaid Live Editor](https://mermaid.live/)');
    lines.push('');
    lines.push('---');
    lines.push('*文档由 Code2Flow CN 自动生成*');

    return lines.join('\n');
  }

  // === Helpers ===

  private sanitize(name: string): string {
    return name.replace(/[^a-zA-Z0-9_]/g, '_').replace(/^(\d)/, '_$1');
  }

  private resolveTarget(importPath: string, fromPath: string): ModuleNode | null {
    const fromDir = path.dirname(fromPath);
    const resolved = path.normalize(path.join(fromDir, importPath));
    for (const ext of ['', '.ts', '.tsx', '.js', '.jsx', '.py', '/index.ts', '/index.js']) {
      const match = this.modules.find(m => m.path === resolved + ext);
      if (match) return match;
    }
    return null;
  }

  private describeArchitecture(): string {
    const totalFuncs = this.modules.reduce((s, m) => s + m.functions.length, 0);
    const totalClasses = this.modules.reduce((s, m) => s + m.classes.length, 0);
    return [
      `项目包含 ${this.modules.length} 个模块、`,
      `${totalFuncs} 个函数、${totalClasses} 个类。`,
      '展示了模块间的依赖关系。',
    ].join('');
  }
}
