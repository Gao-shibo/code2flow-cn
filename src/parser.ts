/**
 * Code2Flow CN - 代码解析器
 * 扫描源码，提取模块结构、函数/类关系
 */

import * as fs from 'fs';
import * as path from 'path';
import { FlowConfig, ModuleNode, FuncNode, ClassNode, ImportRef } from './types';

export class FlowParser {
  private config: FlowConfig;
  private modules: Map<string, ModuleNode> = new Map();

  constructor(config: FlowConfig) {
    this.config = config;
  }

  scanFiles(): string[] {
    const files: string[] = [];
    this.walkDir(this.config.sourceRoot, files);
    return files.filter(f => {
      const ext = path.extname(f).toLowerCase();
      return this.config.extensions.includes(ext);
    });
  }

  private walkDir(dir: string, files: string[]): void {
    const excludes = ['node_modules', '.git', 'dist', 'build', '__pycache__', '.venv', ...this.config.exclude];
    try {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (excludes.includes(entry.name) || entry.name.startsWith('.')) continue;
        const fullPath = path.join(dir, entry.name);
        entry.isDirectory() ? this.walkDir(fullPath, files) : files.push(fullPath);
      }
    } catch { /* skip */ }
  }

  parseAll(): ModuleNode[] {
    const files = this.scanFiles();
    for (const file of files) {
      this.parseFile(file);
    }
    // Resolve import targets
    this.resolveImports();
    // Resolve function call targets
    this.resolveCalls();
    return Array.from(this.modules.values());
  }

  private parseFile(filePath: string): void {
    const content = fs.readFileSync(filePath, 'utf-8');
    const ext = path.extname(filePath).toLowerCase();
    const relPath = path.relative(this.config.sourceRoot, filePath);

    const mod: ModuleNode = {
      path: relPath,
      name: this.toModuleName(relPath),
      label: this.toChineseName(relPath),
      exports: [],
      imports: [],
      functions: [],
      classes: [],
    };

    if (['.ts', '.tsx', '.js', '.jsx'].includes(ext)) {
      this.parseJS(content, mod, filePath);
    } else if (ext === '.py') {
      this.parsePython(content, mod, filePath);
    }

    this.modules.set(relPath, mod);
  }

  private parseJS(content: string, mod: ModuleNode, filePath: string): void {
    // Imports
    const importRe = /import\s+(?:\{([^}]+)\}|(\w+))\s+from\s+['"]([^'"]+)['"]/g;
    let m: RegExpExecArray | null;
    while ((m = importRe.exec(content)) !== null) {
      const symbols = m[1] ? m[1].split(',').map(s => s.trim()).filter(Boolean) : [m[2]];
      mod.imports.push({ source: filePath, target: m[3], symbols });
    }

    // Exports
    const exportRe = /export\s+(?:const|function|class|default|interface|type|enum)\s+(\w+)/g;
    while ((m = exportRe.exec(content)) !== null) {
      mod.exports.push(m[1]);
    }

    // Functions
    const funcRe = /(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)/g;
    while ((m = funcRe.exec(content)) !== null) {
      const func: FuncNode = {
        name: m[1],
        label: this.funcToChinese(m[1]),
        calls: [],
        filePath,
        params: m[2].split(',').filter(Boolean).map(p => p.trim().split(/[:=]/)[0].trim()),
      };

      // Find calls inside this function
      const funcBody = this.extractBody(content, m.index);
      const callRe = /\b(\w+)\s*\(/g;
      let cm;
      while ((cm = callRe.exec(funcBody)) !== null) {
        if (!['if', 'for', 'while', 'switch', 'catch', 'typeof', 'console', 'JSON'].includes(cm[1])) {
          func.calls.push(cm[1]);
        }
      }
      mod.functions.push(func);
    }

    // Arrow functions
    const arrowRe = /(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>/g;
    let am: RegExpExecArray | null;
    while ((am = arrowRe.exec(content)) !== null) {
      if (['require', 'import'].some(k => content.substring(am!.index - 50, am!.index).includes(k))) continue;
      const func: FuncNode = {
        name: am[1],
        label: this.funcToChinese(am[1]),
        calls: [],
        filePath,
        params: am[2].split(',').filter(Boolean).map(p => p.trim().split(/[:=]/)[0].trim()),
      };
      const body = this.extractBody(content, am.index);
      const callRe = /\b(\w+)\s*\(/g;
      let cm;
      while ((cm = callRe.exec(body)) !== null) {
        if (!['if', 'for', 'while', 'switch', 'catch', 'typeof'].includes(cm[1])) {
          func.calls.push(cm[1]);
        }
      }
      mod.functions.push(func);
    }

    // Classes
    const classRe = /(?:export\s+)?class\s+(\w+)(?:\s+extends\s+(\w+))?/g;
    while ((m = classRe.exec(content)) !== null) {
      const cls: ClassNode = {
        name: m[1],
        label: this.classToChinese(m[1]),
        extends: m[2],
        methods: [],
        properties: [],
        filePath,
      };

      // Find methods
      const classBody = this.extractBody(content, m.index);
      const methodRe = /(?:async\s+)?(\w+)\s*\(([^)]*)\)\s*{/g;
      let mm;
      while ((mm = methodRe.exec(classBody)) !== null) {
        if (!['if', 'for', 'while', 'switch', 'constructor', 'super'].includes(mm[1])) {
          cls.methods.push(mm[1]);
        }
      }
      mod.classes.push(cls);
    }
  }

  private parsePython(content: string, mod: ModuleNode, filePath: string): void {
    // Imports
    const importRe = /^(?:from\s+(\S+)\s+)?import\s+(.+)$/gm;
    let m;
    while ((m = importRe.exec(content)) !== null) {
      const source = m[1] || m[2];
      const symbols = m[1] ? m[2].split(',').map(s => s.trim()) : [m[2]];
      mod.imports.push({ source: filePath, target: source, symbols });
    }

    // Functions
    const funcRe = /^def\s+(\w+)\s*\(([^)]*)\)/gm;
    while ((m = funcRe.exec(content)) !== null) {
      if (m[1].startsWith('_') && m[1] !== '__init__') continue;
      const func: FuncNode = {
        name: m[1],
        label: this.funcToChinese(m[1]),
        calls: [],
        filePath,
        params: m[2].split(',').filter(Boolean).map(p => p.trim().split(':')[0].trim()),
      };

      const body = this.extractBody(content, m.index, 'python');
      const callRe = /(\w+)\s*\(/g;
      let cm;
      while ((cm = callRe.exec(body)) !== null) {
        if (!['if', 'for', 'while', 'print', 'len', 'range', 'int', 'str', 'list', 'dict'].includes(cm[1])) {
          func.calls.push(cm[1]);
        }
      }
      mod.functions.push(func);
    }

    // Classes
    const classRe = /^class\s+(\w+)(?:\(([^)]*)\))?/gm;
    while ((m = classRe.exec(content)) !== null) {
      const cls: ClassNode = {
        name: m[1],
        label: this.classToChinese(m[1]),
        extends: m[2] && m[2] !== 'object' ? m[2] : undefined,
        methods: [],
        properties: [],
        filePath,
      };
      mod.classes.push(cls);
    }
  }

  private extractBody(content: string, startIndex: number, lang: string = 'js'): string {
    const open = lang === 'python' ? '\n' : '{';
    const close = lang === 'python' ? '\n\n' : '}';

    // Simple: grab up to 500 chars from function start
    const maxLen = 800;
    const sub = content.substring(startIndex, startIndex + maxLen);

    if (lang === 'python') {
      // For python, find the indented block
      return sub;
    }

    // Find matching braces for JS/TS
    let braceCount = 0;
    let inFunc = false;
    for (let i = 0; i < sub.length; i++) {
      if (sub[i] === '{') { braceCount++; inFunc = true; }
      else if (sub[i] === '}') { braceCount--; if (braceCount === 0 && inFunc) return sub.substring(0, i + 1); }
    }
    return sub;
  }

  private resolveImports(): void {
    for (const mod of this.modules.values()) {
      for (const imp of mod.imports) {
        // Try to resolve relative paths
        const resolved = this.resolveImport(imp.target, mod.path);
        if (!resolved) {
          // External package, keep as-is
          imp.target = this.toModuleName(imp.target);
        }
      }
    }
  }

  private resolveImport(importPath: string, fromFile: string): string | null {
    if (!importPath.startsWith('.')) return null;
    const fromDir = path.dirname(fromFile);
    let resolved = path.normalize(path.join(fromDir, importPath));

    // Try common extensions
    for (const ext of ['', '.ts', '.tsx', '.js', '.jsx', '.py', '/index.ts', '/index.js']) {
      const tryPath = resolved + ext;
      if (this.modules.has(tryPath)) return tryPath;
    }
    return null;
  }

  private resolveCalls(): void {
    const allFuncs = new Map<string, FuncNode>();
    for (const mod of this.modules.values()) {
      for (const f of mod.functions) {
        allFuncs.set(f.name, f);
      }
    }
  }

  // === 命名转换 ===

  private toModuleName(filePath: string): string {
    return path.basename(filePath, path.extname(filePath))
      .replace(/[^a-zA-Z0-9]/g, '_');
  }

  private toChineseName(filePath: string): string {
    const name = path.basename(filePath, path.extname(filePath));
    const patterns: Record<string, string> = {
      'service': '服务',
      'controller': '控制器',
      'model': '模型',
      'handler': '处理器',
      'utils': '工具',
      'helper': '辅助',
      'config': '配置',
      'main': '入口',
      'index': '入口',
      'app': '应用',
      'router': '路由',
      'middleware': '中间件',
      'database': '数据库',
      'user': '用户',
      'order': '订单',
      'product': '商品',
      'auth': '认证',
      'api': 'API',
    };
    for (const [key, val] of Object.entries(patterns)) {
      if (name.toLowerCase().includes(key)) return val + '模块';
    }
    return name + '模块';
  }

  private funcToChinese(name: string): string {
    const map: Record<string, string> = {
      get: '获取', set: '设置', create: '创建', delete: '删除', remove: '移除',
      update: '更新', fetch: '获取', init: '初始化', handle: '处理', process: '处理',
      validate: '验证', parse: '解析', format: '格式化', render: '渲染', build: '构建',
      load: '加载', save: '保存', start: '启动', stop: '停止', run: '运行',
      send: '发送', receive: '接收', connect: '连接', disconnect: '断开',
    };
    for (const [k, v] of Object.entries(map)) {
      if (name.toLowerCase().startsWith(k)) {
        const rest = name.slice(k.length);
        return v + (rest ? rest.replace(/([A-Z])/g, '$1').replace(/([a-z])([A-Z])/g, '$1 $2') : '');
      }
    }
    return name.replace(/([A-Z])/g, '$1').trim();
  }

  private classToChinese(name: string): string {
    const map: Record<string, string> = {
      Controller: '控制器', Service: '服务', Model: '模型',
      Repository: '仓库', Manager: '管理器', Handler: '处理器',
      Factory: '工厂', Builder: '构建器', Router: '路由器',
    };
    for (const [k, v] of Object.entries(map)) {
      if (name.endsWith(k)) return name.slice(0, -k.length) + v;
    }
    return name + '类';
  }
}
