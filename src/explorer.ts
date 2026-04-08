import * as fs from 'fs';
import * as path from 'path';

interface ClassInfo {
  zh: string;
  en: string;
}

interface SectionData {
  title_zh: string;
  title_en: string;
  classes: Record<string, ClassInfo>;
}

type IPCSections = Record<string, SectionData>;

export interface IPCResult {
  /** 原始输入 */
  input: string;
  /** 标准化的IPC号 */
  normalized: string;
  /** 部（A-H） */
  section?: { code: string; zh: string; en: string };
  /** 大类（如 G06） */
  class?: { code: string; zh: string; en: string };
  /** 小类（如 G06F） */
  subclass?: { code: string };
  /** 大组（如 G06F 3） */
  mainGroup?: string;
  /** 小组（如 G06F 3/06） */
  subGroup?: string;
  /** 完整层级路径 */
  hierarchy: string[];
}

export interface SearchResult {
  code: string;
  level: 'section' | 'class';
  zh: string;
  en: string;
}

/**
 * IPC/CPC 国际专利分类号查询与解释工具
 */
export class IPCExplorer {
  private sections: IPCSections;

  constructor(dataPath?: string) {
    const defaultPath = path.join(__dirname, '..', 'data', 'ipc-sections.json');
    const filePath = dataPath || defaultPath;
    this.sections = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  }

  /**
   * 解析 IPC 分类号，返回各层级含义
   *
   * @example
   * explorer.lookup('G06F 3/06')
   * // => { section: { code: 'G', zh: '物理' }, class: { code: 'G06', zh: '计算；推算；计数' }, ... }
   */
  lookup(ipcCode: string): IPCResult {
    const normalized = ipcCode.trim().replace(/\s+/g, ' ').toUpperCase();
    const result: IPCResult = { input: ipcCode, normalized, hierarchy: [] };

    if (normalized.length < 1) return result;

    // 部（Section）: 第1位字母 A-H
    const sectionCode = normalized[0];
    const section = this.sections[sectionCode];
    if (section) {
      result.section = { code: sectionCode, zh: section.title_zh, en: section.title_en };
      result.hierarchy.push(`${sectionCode} - ${section.title_zh}`);
    }

    if (normalized.length < 3) return result;

    // 大类（Class）: 前3位，如 G06
    const classCode = normalized.slice(0, 3);
    const classInfo = section?.classes[classCode];
    if (classInfo) {
      result.class = { code: classCode, zh: classInfo.zh, en: classInfo.en };
      result.hierarchy.push(`${classCode} - ${classInfo.zh}`);
    }

    if (normalized.length < 4) return result;

    // 小类（Subclass）: 前4位，如 G06F
    const subclassCode = normalized.slice(0, 4);
    result.subclass = { code: subclassCode };
    result.hierarchy.push(subclassCode);

    // 大组和小组
    const rest = normalized.slice(4).trim();
    if (rest) {
      const parts = rest.split('/');
      if (parts[0]) {
        result.mainGroup = parts[0].trim();
        result.hierarchy.push(`${subclassCode} ${result.mainGroup}`);
      }
      if (parts[1]) {
        result.subGroup = parts[1].trim();
        result.hierarchy.push(`${subclassCode} ${result.mainGroup}/${result.subGroup}`);
      }
    }

    return result;
  }

  /**
   * 搜索：按关键词查找匹配的 IPC 分类
   *
   * @example
   * explorer.search('半导体')
   * // => [{ code: 'H10', zh: '半导体器件...', en: '...' }]
   */
  search(keyword: string): SearchResult[] {
    const kw = keyword.toLowerCase();
    const results: SearchResult[] = [];

    for (const [sCode, section] of Object.entries(this.sections)) {
      // 搜索部
      if (section.title_zh.toLowerCase().includes(kw) || section.title_en.toLowerCase().includes(kw)) {
        results.push({ code: sCode, level: 'section', zh: section.title_zh, en: section.title_en });
      }
      // 搜索大类
      for (const [cCode, classInfo] of Object.entries(section.classes)) {
        if (
          cCode.toLowerCase().includes(kw) ||
          classInfo.zh.toLowerCase().includes(kw) ||
          classInfo.en.toLowerCase().includes(kw)
        ) {
          results.push({ code: cCode, level: 'class', zh: classInfo.zh, en: classInfo.en });
        }
      }
    }

    return results;
  }

  /**
   * 列出某个部下的所有大类
   */
  listClasses(sectionCode: string): SearchResult[] {
    const section = this.sections[sectionCode.toUpperCase()];
    if (!section) return [];

    return Object.entries(section.classes).map(([code, info]) => ({
      code,
      level: 'class' as const,
      zh: info.zh,
      en: info.en,
    }));
  }

  /**
   * 列出所有8个部
   */
  listSections(): SearchResult[] {
    return Object.entries(this.sections).map(([code, section]) => ({
      code,
      level: 'section' as const,
      zh: section.title_zh,
      en: section.title_en,
    }));
  }

  /**
   * 批量解析多个 IPC 号
   */
  batchLookup(codes: string[]): IPCResult[] {
    return codes.map((code) => this.lookup(code));
  }
}
