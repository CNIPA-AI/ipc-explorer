#!/usr/bin/env node

import { IPCExplorer } from './explorer';

const explorer = new IPCExplorer();

const args = process.argv.slice(2);
const command = args[0];
const query = args.slice(1).join(' ');

function printHelp() {
  console.log(`
ipc-explorer - IPC/CPC 国际专利分类号查询工具

用法:
  ipc-explorer lookup <IPC号>       解析 IPC 分类号，返回各层级含义
  ipc-explorer search <关键词>      按关键词搜索匹配的 IPC 分类
  ipc-explorer list [部代码]        列出所有部，或指定部下的所有大类
  ipc-explorer batch <IPC号1,IPC号2,...>  批量解析多个 IPC 号

示例:
  ipc-explorer lookup G06F
  ipc-explorer lookup "G06F 3/06"
  ipc-explorer search 半导体
  ipc-explorer search computing
  ipc-explorer list
  ipc-explorer list G
  ipc-explorer batch G06F,H01L,A61K
`);
}

function printResult(result: any, indent = 0) {
  const pad = ' '.repeat(indent);
  if (result.section) {
    console.log(`${pad}部 (Section):  ${result.section.code} - ${result.section.zh} (${result.section.en})`);
  }
  if (result.class) {
    console.log(`${pad}大类 (Class):  ${result.class.code} - ${result.class.zh} (${result.class.en})`);
  }
  if (result.subclass) {
    console.log(`${pad}小类 (Subclass): ${result.subclass.code}`);
  }
  if (result.mainGroup) {
    console.log(`${pad}大组 (Main Group): ${result.subclass?.code} ${result.mainGroup}`);
  }
  if (result.subGroup) {
    console.log(`${pad}小组 (Sub Group):  ${result.subclass?.code} ${result.mainGroup}/${result.subGroup}`);
  }
  if (result.hierarchy.length > 0) {
    console.log(`${pad}层级路径:`);
    result.hierarchy.forEach((h: string, i: number) => {
      console.log(`${pad}  ${'  '.repeat(i)}└─ ${h}`);
    });
  }
}

switch (command) {
  case 'lookup': {
    if (!query) {
      console.error('请提供 IPC 分类号，如: ipc-explorer lookup G06F');
      process.exit(1);
    }
    const result = explorer.lookup(query);
    console.log(`\n查询: ${result.input} → ${result.normalized}\n`);
    printResult(result);
    console.log();
    break;
  }

  case 'search': {
    if (!query) {
      console.error('请提供搜索关键词，如: ipc-explorer search 半导体');
      process.exit(1);
    }
    const results = explorer.search(query);
    if (results.length === 0) {
      console.log(`\n未找到与 "${query}" 相关的分类。\n`);
    } else {
      console.log(`\n搜索 "${query}" 找到 ${results.length} 条结果:\n`);
      results.forEach((r) => {
        const levelLabel = r.level === 'section' ? '部' : '大类';
        console.log(`  [${levelLabel}] ${r.code} - ${r.zh} (${r.en})`);
      });
      console.log();
    }
    break;
  }

  case 'list': {
    if (query) {
      const classes = explorer.listClasses(query);
      if (classes.length === 0) {
        console.log(`\n未找到部 "${query}"，有效部代码为 A-H。\n`);
      } else {
        const sections = explorer.listSections();
        const sec = sections.find((s) => s.code === query.toUpperCase());
        console.log(`\n${query.toUpperCase()} 部 - ${sec?.zh || ''} 下的所有大类:\n`);
        classes.forEach((c) => {
          console.log(`  ${c.code} - ${c.zh} (${c.en})`);
        });
        console.log(`\n共 ${classes.length} 个大类。\n`);
      }
    } else {
      const sections = explorer.listSections();
      console.log('\nIPC 分类体系 - 8个部:\n');
      sections.forEach((s) => {
        console.log(`  ${s.code} - ${s.zh} (${s.en})`);
      });
      console.log();
    }
    break;
  }

  case 'batch': {
    if (!query) {
      console.error('请提供以逗号分隔的 IPC 号，如: ipc-explorer batch G06F,H01L');
      process.exit(1);
    }
    const codes = query.split(',').map((c) => c.trim());
    const results = explorer.batchLookup(codes);
    console.log(`\n批量查询 ${results.length} 个分类号:\n`);
    results.forEach((r, i) => {
      console.log(`--- [${i + 1}] ${r.normalized} ---`);
      printResult(r, 2);
      console.log();
    });
    break;
  }

  case 'help':
  case '--help':
  case '-h':
    printHelp();
    break;

  default:
    if (command) {
      console.error(`未知命令: ${command}`);
    }
    printHelp();
    break;
}
