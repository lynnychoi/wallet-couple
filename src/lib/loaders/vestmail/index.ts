/**
 * VestMail (우리은행 보안메일) 로더 모듈
 *
 * 브라우저 기반 복호화 지원
 * - VestMail 감지: isVestmail()
 * - 스크립트 주입: injectCallbackScript()
 * - HTML 파싱: parseWooriHtmlTable()
 */

export { isVestmail, injectCallbackScript } from './inject';
export { parseWooriHtmlTable } from './parser';
