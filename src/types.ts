/**
 * Code2Flow CN - 核心类型定义
 */

export interface FlowConfig {
  sourceRoot: string;
  outputDir: string;
  projectName: string;
  diagramTypes: DiagramType[];
  maxDepth: number;
  exclude: string[];
  extensions: string[];
}

export type DiagramType = 'architecture' | 'flowchart' | 'class' | 'callgraph' | 'all';

export interface ModuleNode {
  path: string;
  name: string;
  label: string;
  exports: string[];
  imports: ImportRef[];
  functions: FuncNode[];
  classes: ClassNode[];
}

export interface ImportRef {
  source: string;
  target: string;
  symbols: string[];
}

export interface FuncNode {
  name: string;
  label: string;
  calls: string[];
  filePath: string;
  params: string[];
}

export interface ClassNode {
  name: string;
  label: string;
  extends?: string;
  methods: string[];
  properties: string[];
  filePath: string;
}

export interface DiagramOutput {
  type: DiagramType;
  title: string;
  mermaidCode: string;
  description: string;
  outputPath: string;
}
