#!/usr/bin/env node
/**
 * Code2Flow CN - CLI 入口
 * 用法: code2flow [选项]
 */

import * as path from 'path';
import { FlowConfig, DiagramType } from './types';
import { FlowParser } from './parser';
import { DiagramGenerator } from './generator';

function parseArgs(): FlowConfig {
  const args = process.argv.slice(2);

  const config: FlowConfig = {
    sourceRoot: '.',
    outputDir: './diagrams',
    projectName: '',
    diagramTypes: ['all'],
    maxDepth: 10,
    exclude: [],
    extensions: ['.ts', '.tsx', '.js', '.jsx', '.py'],
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '-i': case '--input':
        config.sourceRoot = args[++i] || '.';
        break;
      case '-o': case '--output':
        config.outputDir = args[++i] || './diagrams';
        break;
      case '-n': case '--name':
        config.projectName = args[++i] || '';
        break;
      case '-t': case '--type':
        config.diagramTypes = (args[++i] || 'all').split(',') as DiagramType[];
        break;
      case '-e': case '--exclude':
        config.exclude = (args[++i] || '').split(',').map(s => s.trim());
        break;
      case '--extensions':
        config.extensions = (args[++i] || '').split(',').map(s => s.trim());
        break;
      case '-h': case '--help':
        printHelp();
        process.exit(0);
      case '-v': case '--version':
        console.log('code2flow-cn v1.0.0');
        process.exit(0);
    }
  }

  if (!config.projectName) {
    try {
      const pkg = require(path.resolve(config.sourceRoot, 'package.json'));
      config.projectName = pkg.name || path.basename(path.resolve(config.sourceRoot));
    } catch {
      config.projectName = path.basename(path.resolve(config.sourceRoot));
    }
  }

  return config;
}

function printHelp(): void {
  console.log(`
╔══════════════════════════════════════════════╗
║      📊 Code2Flow CN v1.0.0                  ║
║   代码一键生成流程图 / 架构图 / 类图          ║
╚══════════════════════════════════════════════╝

用法: code2flow [选项]

选项:
  -i, --input <dir>     源代码目录 (默认: .)
  -o, --output <dir>    图表输出目录 (默认: ./diagrams)
  -n, --name <name>     项目名称 (默认: 自动检测)
  -t, --type <types>    图表类型，逗号分隔
                        可选: architecture,flowchart,class,callgraph,all
  -e, --exclude <dirs>  排除目录，逗号分隔
  --extensions <exts>   文件扩展名，逗号分隔
  -h, --help            显示帮助
  -v, --version         显示版本

示例:
  code2flow                           # 生成全部图表
  code2flow -t architecture,class     # 只生成架构图和类图
  code2flow -i ./src -o ./docs/diagrams  # 指定目录

图表说明:
  🏗️  architecture  模块依赖图
  🔄  flowchart     数据/控制流图
  🏛️  class         类图和继承关系
  📞  callgraph     函数调用关系图

支持语言: TypeScript, JavaScript, Python
`);
}

async function main(): Promise<void> {
  console.log('\n📊 Code2Flow CN - 代码可视化中...\n');

  const config = parseArgs();

  console.log(`📁 源码: ${path.resolve(config.sourceRoot)}`);
  console.log(`📊 输出: ${path.resolve(config.outputDir)}`);
  console.log(`📝 类型: ${config.diagramTypes.join(', ')}`);

  // 解析
  const parser = new FlowParser(config);
  const modules = parser.parseAll();

  if (modules.length === 0) {
    console.log('⚠️  未找到源代码文件\n');
    process.exit(0);
  }

  console.log(`\n🔍 解析完成: ${modules.length} 个模块`);
  const totalFuncs = modules.reduce((s, m) => s + m.functions.length, 0);
  const totalClasses = modules.reduce((s, m) => s + m.classes.length, 0);
  console.log(`   函数: ${totalFuncs} | 类: ${totalClasses}\n`);

  // 生成
  const gen = new DiagramGenerator(modules, config.projectName, path.resolve(config.outputDir));
  const outputs = gen.generate(config.diagramTypes);

  console.log('📊 生成图表:');
  for (const out of outputs) {
    console.log(`   ✅ ${out.title}`);
  }

  const written = gen.writeAll(outputs);

  console.log(`\n✅ 完成! ${written.length} 个文件已生成`);
  console.log(`📂 ${path.resolve(config.outputDir)}/README.md\n`);
}

main().catch(err => {
  console.error('❌ 错误:', err.message);
  process.exit(1);
});
