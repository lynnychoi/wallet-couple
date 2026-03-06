/**
 * Parser Factory - 카드사별 파서 선택 및 실행
 * Strategy Pattern을 사용하여 다양한 카드사 명세서를 처리
 * 비밀번호 보호 파일 지원 (officecrypto-tool + xlsx-populate)
 * PDF 파일 지원 (pdfjs-dist)
 */

import * as XLSX from 'xlsx';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const XlsxPopulate = require('xlsx-populate');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const officeCrypto = require('officecrypto-tool');
import type { ParseResult, SourceType } from '@/types';
import type { Parser, ParseOptions, ExcelRow } from './types';
import { ParseError } from './types';
import { HyundaiParser } from './hyundai';
import { SamsungParser } from './samsung';
import { LotteParser } from './lotte';
import { KBParser } from './kb';
import { ManualEntryParser } from './manual';
import { OnnuriParser } from './onnuri';
import { SeongnamParser } from './seongnam';
import { WooriParser } from './woori';
import { WooriExcelParser } from './woori-excel';
import { TossBankParser } from './tossbank';
import { isVestmail } from './vestmail';
import { isWooriPdf, parseWooriPdf } from './woori-pdf';

/** 등록된 파서 목록 (우선순위 순) */
const parsers: Parser[] = [
  new ManualEntryParser(), // 직접입력 파일 우선 처리
  new HyundaiParser(),
  new SamsungParser(),
  new LotteParser(),
  new KBParser(),
  new OnnuriParser(),
  new SeongnamParser(),
  new TossBankParser(),    // 토스뱅크 (소득/지출 모두 처리) - 우리은행보다 먼저 체크
  new WooriExcelParser(),  // 우리은행 엑셀(.xlsx) 형식 - 기존 WooriParser보다 먼저 체크
  new WooriParser(),       // 우리은행 HTML 테이블(.xls) 형식
];

/**
 * 파일 버퍼에서 엑셀 데이터를 읽어옴
 */
export function readExcelFile(
  buffer: ArrayBuffer,
  sheetIndex = 0
): ExcelRow[] {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[sheetIndex];

  if (!sheetName) {
    throw new ParseError(
      `Sheet index ${sheetIndex} not found`,
      'INVALID_DATA'
    );
  }

  const sheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json<ExcelRow>(sheet, {
    header: 1,
    defval: '',
  });

  return data;
}

/**
 * 파일명과 헤더를 분석하여 적절한 파서 선택
 * 모든 시트에서 헤더를 추출하여 확인
 */
export function selectParser(
  fileName: string,
  allData: ExcelRow[][]
): Parser | null {
  // 모든 시트에서 첫 10행의 헤더 정보 추출
  const headers: string[] = [];
  for (const sheetData of allData) {
    for (let i = 0; i < Math.min(10, sheetData.length); i++) {
      const row = sheetData[i];
      if (Array.isArray(row)) {
        row.forEach((cell) => {
          if (cell && typeof cell === 'string') {
            headers.push(cell);
          }
        });
      }
    }
  }

  // 각 파서에게 파싱 가능 여부 확인
  for (const parser of parsers) {
    if (parser.canParse(fileName, headers)) {
      return parser;
    }
  }

  return null;
}

/**
 * officecrypto-tool로 암호화 여부 확인
 */
function isEncryptedFile(buffer: Buffer): boolean {
  try {
    return officeCrypto.isEncrypted(buffer);
  } catch {
    return false;
  }
}

/**
 * 비밀번호 보호 파일 여부 확인 (에러 메시지 기반)
 */
function isPasswordProtected(error: unknown): boolean {
  const errorMsg = String(error);
  return (
    errorMsg.includes('password-protected') ||
    errorMsg.includes("Can't find end of central directory")
  );
}

/**
 * officecrypto-tool로 암호화된 파일 복호화
 */
async function decryptWithOfficeCrypto(
  buffer: Buffer,
  password: string
): Promise<Buffer> {
  try {
    const decrypted = await officeCrypto.decrypt(buffer, { password });
    return decrypted;
  } catch (error) {
    const errorMsg = String(error);
    if (errorMsg.includes('password') || errorMsg.includes('incorrect')) {
      throw new ParseError('비밀번호가 올바르지 않습니다.', 'WRONG_PASSWORD');
    }
    throw error;
  }
}

/**
 * xlsx-populate로 비밀번호 보호 파일 읽기 (ZIP 기반 암호화)
 */
async function readPasswordProtectedFile(
  buffer: ArrayBuffer,
  password: string
): Promise<ExcelRow[][]> {
  try {
    const workbook = await XlsxPopulate.fromDataAsync(Buffer.from(buffer), { password });
    const sheets = workbook.sheets();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const allData: ExcelRow[][] = sheets.map((sheet: any) => {
      const usedRange = sheet.usedRange();
      if (!usedRange) return [];

      const startRow = usedRange.startCell().rowNumber();
      const endRow = usedRange.endCell().rowNumber();
      const startCol = usedRange.startCell().columnNumber();
      const endCol = usedRange.endCell().columnNumber();

      const data: ExcelRow[] = [];
      for (let r = startRow; r <= endRow; r++) {
        const row: ExcelRow = [];
        for (let c = startCol; c <= endCol; c++) {
          const cell = sheet.cell(r, c);
          const value = cell.value();
          row.push(value !== undefined ? value : '');
        }
        data.push(row);
      }
      return data;
    });

    return allData;
  } catch (error) {
    const errorMsg = String(error);
    if (errorMsg.includes('password') || errorMsg.includes('decrypt')) {
      throw new ParseError('비밀번호가 올바르지 않습니다.', 'WRONG_PASSWORD');
    }
    throw error;
  }
}

/**
 * HTML 파일 여부 확인
 */
function isHtmlFile(fileName: string, buffer: ArrayBuffer): boolean {
  // 확장자 체크
  if (fileName.toLowerCase().endsWith('.html') || fileName.toLowerCase().endsWith('.htm')) {
    return true;
  }
  // 내용 시그니처 체크
  const text = new TextDecoder('utf-8').decode(buffer.slice(0, 500));
  return text.includes('<!DOCTYPE html>') || text.includes('<html') || text.includes('<!doctype html>');
}

/**
 * PDF 파일 여부 확인
 */
function isPdfFile(fileName: string, buffer: ArrayBuffer): boolean {
  // 확장자 체크
  if (fileName.toLowerCase().endsWith('.pdf')) {
    return true;
  }
  // PDF 시그니처 체크 (%PDF-)
  const header = new Uint8Array(buffer.slice(0, 5));
  const signature = String.fromCharCode(...header);
  return signature === '%PDF-';
}

/**
 * PDF 파일에서 텍스트 추출 (pdfjs-dist 사용)
 */
async function extractPdfText(buffer: ArrayBuffer): Promise<string> {
  const path = await import('path');
  const { pathToFileURL } = await import('url');
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');

  // Worker 경로 설정 (Node.js 환경에서 file:// URL 필요)
  const workerPath = path.resolve('./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs');
  pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;

  const uint8Array = new Uint8Array(buffer);
  const cmapUrl = path.resolve('./node_modules/pdfjs-dist/cmaps/') + '/';
  const standardFontDataUrl = path.resolve('./node_modules/pdfjs-dist/standard_fonts/') + '/';

  const loadingTask = pdfjsLib.getDocument({
    data: uint8Array,
    cMapUrl: cmapUrl,
    cMapPacked: true,
    standardFontDataUrl,
  });

  const pdf = await loadingTask.promise;
  let allText = '';

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
    allText += pageText + '\n';
  }

  return allText;
}

/**
 * PDF 파일 파싱
 */
async function parsePdfFile(
  buffer: ArrayBuffer,
  options: ParseOptions
): Promise<ParseResult> {
  const { fileName } = options;

  try {
    // PDF에서 텍스트 추출
    const pdfText = await extractPdfText(buffer);

    // 우리은행 PDF 확인 및 파싱
    if (isWooriPdf(pdfText)) {
      return parseWooriPdf(pdfText);
    }

    // 지원하지 않는 PDF 형식
    return {
      success: false,
      data: [],
      source_type: '기타',
      total_amount: 0,
      error: '지원하지 않는 PDF 형식입니다. (현재 우리은행 PDF만 지원)',
    };
  } catch (error) {
    return {
      success: false,
      data: [],
      source_type: '기타',
      total_amount: 0,
      error: `PDF 파싱 중 오류 발생: ${String(error)}`,
    };
  }
}

/**
 * HTML 테이블을 ExcelRow[][] 형식으로 파싱
 * 카드사 HTML 파일 (.xls 확장자이지만 실제로는 HTML 테이블)을 처리
 * @param mergeAllTables true면 모든 테이블을 하나로 합침 (카드사 파일용)
 */
function parseHtmlTables(htmlContent: string, mergeAllTables = false): ExcelRow[][] {
  const allData: ExcelRow[][] = [];
  const mergedRows: ExcelRow[] = [];

  // 모든 <table> 태그 찾기
  const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi;
  let tableMatch;

  while ((tableMatch = tableRegex.exec(htmlContent)) !== null) {
    const tableContent = tableMatch[1];
    const rows: ExcelRow[] = [];

    // <tr> 태그 찾기
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch;

    while ((rowMatch = rowRegex.exec(tableContent)) !== null) {
      const rowContent = rowMatch[1];
      const cells: (string | number)[] = [];

      // <td> 또는 <th> 태그 찾기
      const cellRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
      let cellMatch;

      while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
        let cellValue = cellMatch[1]
          .replace(/<[^>]*>/g, '') // HTML 태그 제거
          .replace(/&nbsp;/gi, ' ') // &nbsp; 처리 (대소문자 무시)
          .replace(/&#160;/gi, ' ') // &#160; 처리
          .replace(/\u00A0/g, ' ') // 실제 non-breaking space 처리
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .trim();

        // 숫자 형식 변환 시도 (콤마 제거 후)
        const numStr = cellValue.replace(/,/g, '');
        if (/^-?\d+$/.test(numStr)) {
          cells.push(parseInt(numStr, 10));
        } else {
          cells.push(cellValue);
        }
      }

      if (cells.length > 0) {
        rows.push(cells);
        if (mergeAllTables) {
          mergedRows.push(cells);
        }
      }
    }

    if (rows.length > 0 && !mergeAllTables) {
      allData.push(rows);
    }
  }

  // 카드사 파일의 경우 모든 테이블을 하나로 합쳐서 반환
  if (mergeAllTables && mergedRows.length > 0) {
    return [mergedRows];
  }

  return allData;
}

/**
 * 카드사 HTML 파일인지 확인 (현대카드, 롯데카드 등)
 */
function isCardCompanyHtml(htmlContent: string, fileName: string): boolean {
  const fileNameLower = fileName.toLowerCase();

  // 파일명으로 확인
  if (
    fileNameLower.includes('hyundai') ||
    fileNameLower.includes('현대') ||
    fileNameLower.includes('이용대금명세서') ||
    fileNameLower.includes('롯데') ||
    fileNameLower.includes('lotte')
  ) {
    return true;
  }

  // 내용으로 확인
  if (
    htmlContent.includes('결제원금') ||
    htmlContent.includes('이용가맹점') ||
    htmlContent.includes('이용대금명세서')
  ) {
    return true;
  }

  return false;
}

/**
 * HTML 파일 파싱 (VestMail 보안메일 및 카드사 HTML 파일)
 *
 * VestMail 파일은 브라우저에서 복호화가 필요하므로
 * VESTMAIL_BROWSER_REQUIRED 에러를 던져 클라이언트에서 처리하도록 함
 *
 * 카드사 HTML 파일은 테이블을 파싱하여 일반 Excel 파일처럼 처리
 */
async function parseHtmlFile(
  buffer: ArrayBuffer,
  options: ParseOptions
): Promise<ParseResult> {
  const { fileName } = options;
  const htmlContent = new TextDecoder('utf-8').decode(buffer);

  // VestMail 감지 - 브라우저 복호화 필요
  if (isVestmail(htmlContent)) {
    throw new ParseError(
      '우리은행 보안메일은 브라우저에서 복호화가 필요합니다.',
      'VESTMAIL_BROWSER_REQUIRED',
      { fileName }
    );
  }

  // 카드사 HTML 파일 처리 (현대카드, 롯데카드 등)
  if (isCardCompanyHtml(htmlContent, fileName)) {
    // 카드사 파일은 모든 테이블을 하나로 합쳐서 처리 (총합계 행이 다른 테이블에 있을 수 있음)
    const allData = parseHtmlTables(htmlContent, true);

    if (allData.length === 0) {
      return {
        success: false,
        data: [],
        source_type: '기타',
        total_amount: 0,
        error: 'HTML 파일에서 테이블을 찾을 수 없습니다.',
      };
    }

    // 파서 선택
    const parser = selectParser(fileName, allData);

    if (!parser) {
      return {
        success: false,
        data: [],
        source_type: '기타',
        total_amount: 0,
        error: '지원하지 않는 카드사 형식입니다.',
      };
    }

    // 파싱 실행
    const htmlResult = parser.parse(allData, fileName);

    // 식별자 추출 (owner 불일치 감지용)
    if (htmlResult.success && parser.extractIdentifiers) {
      htmlResult.identifiers = parser.extractIdentifiers(allData, fileName);
    }
    // 이름 추출 (이름 기반 owner 감지용)
    if (htmlResult.success && parser.extractNames) {
      htmlResult.names = parser.extractNames(allData, fileName);
    }

    return htmlResult;
  }

  return {
    success: false,
    data: [],
    source_type: '기타',
    total_amount: 0,
    error: '지원하지 않는 HTML 형식입니다.',
  };
}

/**
 * 파일을 파싱하여 표준 형식으로 변환
 */
export async function parseFile(
  buffer: ArrayBuffer,
  options: ParseOptions
): Promise<ParseResult> {
  const { fileName, password } = options;
  const nodeBuffer = Buffer.from(buffer);

  try {
    // PDF 파일 처리 (우리은행 PDF 등)
    if (isPdfFile(fileName, buffer)) {
      return await parsePdfFile(buffer, options);
    }

    // HTML 파일 처리 (VestMail 등)
    if (isHtmlFile(fileName, buffer)) {
      return await parseHtmlFile(buffer, options);
    }

    let allData: ExcelRow[][];

    // 1. officecrypto-tool로 암호화 여부 먼저 확인
    const encrypted = isEncryptedFile(nodeBuffer);

    if (encrypted) {
      // 암호화된 파일
      if (!password) {
        throw new ParseError(
          '비밀번호가 필요합니다.',
          'PASSWORD_REQUIRED',
          { fileName }
        );
      }

      // officecrypto-tool로 복호화
      const decrypted = await decryptWithOfficeCrypto(nodeBuffer, password);

      // 복호화된 파일을 XLSX로 읽기
      const workbook = XLSX.read(decrypted, { type: 'buffer' });
      allData = workbook.SheetNames.map((name) => {
        const sheet = workbook.Sheets[name];
        return XLSX.utils.sheet_to_json<ExcelRow>(sheet, {
          header: 1,
          defval: '',
        });
      });
    } else {
      // 2. 암호화되지 않은 파일 - 일반 XLSX로 시도
      try {
        const workbook = XLSX.read(buffer, { type: 'array' });
        allData = workbook.SheetNames.map((name) => {
          const sheet = workbook.Sheets[name];
          return XLSX.utils.sheet_to_json<ExcelRow>(sheet, {
            header: 1,
            defval: '',
          });
        });
      } catch (xlsxError) {
        // 비밀번호 보호 파일인 경우 (ZIP 기반 암호화)
        if (isPasswordProtected(xlsxError)) {
          if (!password) {
            throw new ParseError(
              '비밀번호가 필요합니다.',
              'PASSWORD_REQUIRED',
              { fileName }
            );
          }
          // xlsx-populate로 파일 열기 시도
          allData = await readPasswordProtectedFile(buffer, password);
        } else {
          throw xlsxError;
        }
      }
    }

    // 파서 선택 (모든 시트 데이터 전달)
    const parser = selectParser(fileName, allData);

    if (!parser) {
      return {
        success: false,
        data: [],
        source_type: '기타',
        total_amount: 0,
        error: '지원하지 않는 파일 형식입니다.',
      };
    }

    // 파싱 실행 (일부 파서는 여러 시트 필요)
    const result = parser.parse(allData, fileName);

    // 식별자 추출 (owner 불일치 감지용)
    if (result.success && parser.extractIdentifiers) {
      result.identifiers = parser.extractIdentifiers(allData, fileName);
    }
    // 이름 추출 (이름 기반 owner 감지용)
    if (result.success && parser.extractNames) {
      result.names = parser.extractNames(allData, fileName);
    }

    return result;
  } catch (error) {
    if (error instanceof ParseError) {
      return {
        success: false,
        data: [],
        source_type: '기타',
        total_amount: 0,
        error: error.message,
        error_code: error.code,
      };
    }

    return {
      success: false,
      data: [],
      source_type: '기타',
      total_amount: 0,
      error: `파일 파싱 중 오류 발생: ${String(error)}`,
    };
  }
}

/**
 * 지원하는 카드사 목록 조회
 */
export function getSupportedSources(): SourceType[] {
  return parsers.map((p) => p.sourceType);
}

export { HyundaiParser, SamsungParser, LotteParser, KBParser, ManualEntryParser, OnnuriParser, SeongnamParser, WooriParser, WooriExcelParser, TossBankParser };
