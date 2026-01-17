/**
 * 하드코딩된 색상을 Tailwind 커스텀 클래스로 교체
 */

const fs = require('fs');
const path = require('path');

// 교체 패턴 정의
const replacements = [
  // 브랜드 색상 (#3182F6)
  { from: /bg-\[#3182F6\]/g, to: 'bg-brand-primary' },
  { from: /text-\[#3182F6\]/g, to: 'text-brand-primary' },
  { from: /border-\[#3182F6\]/g, to: 'border-brand-primary' },
  { from: /ring-\[#3182F6\]/g, to: 'ring-brand-primary' },
  { from: /from-\[#3182F6\]/g, to: 'from-brand-primary' },
  { from: /to-\[#3182F6\]/g, to: 'to-brand-primary' },

  // 투명도 포함 (#3182F6/10, #3182F6/20 등)
  { from: /bg-\[#3182F6\]\/(\d+)/g, to: 'bg-brand-primary/$1' },
  { from: /text-\[#3182F6\]\/(\d+)/g, to: 'text-brand-primary/$1' },
  { from: /border-\[#3182F6\]\/(\d+)/g, to: 'border-brand-primary/$1' },
  { from: /ring-\[#3182F6\]\/(\d+)/g, to: 'ring-brand-primary/$1' },

  // Hover 상태 (#1B64DA)
  { from: /hover:bg-\[#1B64DA\]/g, to: 'hover:bg-brand-primary-hover' },
  { from: /hover:text-\[#1B64DA\]/g, to: 'hover:text-brand-primary-hover' },
  { from: /hover:border-\[#1B64DA\]/g, to: 'hover:border-brand-primary-hover' },
];

// 제외할 파일/디렉토리
const excludePatterns = [
  'node_modules',
  '.next',
  'dist',
  'build',
  'colors.ts', // 색상 정의 파일은 제외
  'tailwind.config.ts', // Tailwind 설정 파일도 제외
  'generate-icons.js', // 아이콘 생성 스크립트 제외
];

/**
 * 파일을 교체할지 확인
 */
function shouldProcessFile(filePath) {
  return excludePatterns.every(pattern => !filePath.includes(pattern));
}

/**
 * 파일 내용 교체
 */
function replaceInFile(filePath) {
  if (!shouldProcessFile(filePath)) {
    return { processed: false, changes: 0 };
  }

  let content = fs.readFileSync(filePath, 'utf8');
  let changes = 0;
  const originalContent = content;

  // 모든 교체 패턴 적용
  replacements.forEach(({ from, to }) => {
    const matches = content.match(from);
    if (matches) {
      changes += matches.length;
      content = content.replace(from, to);
    }
  });

  // 변경사항이 있으면 파일 저장
  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf8');
    return { processed: true, changes };
  }

  return { processed: false, changes: 0 };
}

/**
 * 디렉토리 재귀 탐색
 */
function processDirectory(dirPath) {
  const files = fs.readdirSync(dirPath);
  const results = [];

  files.forEach(file => {
    const filePath = path.join(dirPath, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      if (shouldProcessFile(filePath)) {
        results.push(...processDirectory(filePath));
      }
    } else if (
      (file.endsWith('.tsx') || file.endsWith('.ts') || file.endsWith('.jsx') || file.endsWith('.js')) &&
      shouldProcessFile(filePath)
    ) {
      const result = replaceInFile(filePath);
      if (result.processed) {
        results.push({ file: filePath, changes: result.changes });
      }
    }
  });

  return results;
}

// 메인 실행
console.log('🔍 하드코딩된 색상을 Tailwind 클래스로 교체 중...\n');

const srcPath = path.join(__dirname, '..', 'src');
const results = processDirectory(srcPath);

// 결과 출력
console.log('✅ 교체 완료!\n');
console.log(`📊 처리된 파일: ${results.length}개`);
console.log(`🔄 총 교체 횟수: ${results.reduce((sum, r) => sum + r.changes, 0)}개\n`);

if (results.length > 0) {
  console.log('📝 변경된 파일 목록:');
  results.forEach(({ file, changes }) => {
    const relativePath = path.relative(path.join(__dirname, '..'), file);
    console.log(`  - ${relativePath} (${changes}개 교체)`);
  });
}
