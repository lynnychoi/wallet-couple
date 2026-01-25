/**
 * VestMail 브라우저 복호화를 위한 스크립트 주입 모듈
 */

/**
 * VestMail HTML인지 확인
 */
export function isVestmail(html: string): boolean {
  return (
    html.includes('vestmail') ||
    html.includes('VestMail') ||
    html.includes('VESTMAIL') ||
    (html.includes('var s= new Array()') && html.includes('doAction'))
  );
}

/**
 * VestMail HTML에 데이터 전송 스크립트 주입
 */
export function injectCallbackScript(html: string, origin: string): string {
  // 1. 맨 앞에 주입할 스크립트 (document.write를 감싸기)
  const earlyScript = `
<script>
(function() {
  console.log('[VestMail-Early] 초기 스크립트 로드');

  // 원본 document.write 저장
  var originalWrite = document.write.bind(document);
  var writeBuffer = '';
  var isBuffering = false;

  // document.write 가로채기
  document.write = function(content) {
    console.log('[VestMail-Early] document.write 호출, 길이:', content ? content.length : 0);

    // 원본 호출
    originalWrite(content);

    // 복호화된 내용인지 확인 (거래 데이터 포함)
    if (content && (content.indexOf('거래일시') !== -1 || content.indexOf('기재내용') !== -1)) {
      console.log('[VestMail-Early] 복호화된 데이터 감지!');
      setTimeout(function() {
        injectButton();
      }, 500);
    }
  };

  // 버튼 주입 함수를 전역으로
  window.__vestmailInjectButton = function() {
    injectButton();
  };

  function injectButton() {
    if (document.getElementById('__vestmail_send_btn')) return;
    if (!document.body) {
      setTimeout(injectButton, 100);
      return;
    }

    console.log('[VestMail-Early] 버튼 생성');
    var btn = document.createElement('button');
    btn.id = '__vestmail_send_btn';
    btn.innerText = '✓ 데이터 가져오기';
    btn.style.cssText = 'position:fixed;top:20px;left:20px;z-index:99999;' +
      'padding:16px 24px;font-size:18px;font-weight:bold;' +
      'background:#0067ac;color:white;border:none;border-radius:8px;' +
      'cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.3);';

    btn.onclick = function() {
      console.log('[VestMail-Early] 버튼 클릭');
      console.log('[VestMail-Early] window.opener:', window.opener);
      console.log('[VestMail-Early] target origin:', '${origin}');

      var html = document.body.innerHTML;

      // iframe 내용도 수집
      var iframes = document.querySelectorAll('iframe');
      for (var i = 0; i < iframes.length; i++) {
        try {
          var doc = iframes[i].contentDocument || iframes[i].contentWindow.document;
          if (doc && doc.body) html += doc.body.innerHTML;
        } catch(e) {}
      }

      console.log('[VestMail-Early] HTML 길이:', html.length);

      if (window.opener) {
        try {
          window.opener.postMessage({ type: 'VESTMAIL_DECRYPTED', html: html }, '${origin}');
          console.log('[VestMail-Early] postMessage 전송 완료');
          btn.innerText = '✓ 전송 완료!';
          btn.style.background = '#28a745';
          setTimeout(function() { window.close(); }, 2000);
        } catch(e) {
          console.error('[VestMail-Early] postMessage 오류:', e);
          alert('데이터 전송 오류: ' + e.message);
        }
      } else {
        console.error('[VestMail-Early] window.opener 없음');
        alert('원본 창을 찾을 수 없습니다.');
      }
    };

    document.body.appendChild(btn);
  }
})();
</script>
`;

  // 2. 맨 뒤에 주입할 스크립트 (폴백용 - 주기적 체크)
  const lateScript = `
<script>
(function() {
  console.log('[VestMail-Late] 후반 스크립트 로드');

  var checkCount = 0;
  var interval = setInterval(function() {
    checkCount++;

    // 이미 버튼이 있으면 중단
    if (document.getElementById('__vestmail_send_btn')) {
      clearInterval(interval);
      return;
    }

    // body 텍스트에서 거래 데이터 확인
    var bodyText = document.body ? document.body.innerText : '';
    if (bodyText.indexOf('거래일시') !== -1 && bodyText.indexOf('기재내용') !== -1) {
      console.log('[VestMail-Late] 거래 데이터 발견!');
      clearInterval(interval);

      if (window.__vestmailInjectButton) {
        window.__vestmailInjectButton();
      } else {
        // Early script가 없으면 직접 버튼 생성
        createButton();
      }
    }

    if (checkCount > 120) { // 60초
      clearInterval(interval);
    }
  }, 500);

  function createButton() {
    if (document.getElementById('__vestmail_send_btn')) return;

    var btn = document.createElement('button');
    btn.id = '__vestmail_send_btn';
    btn.innerText = '✓ 데이터 가져오기';
    btn.style.cssText = 'position:fixed;top:20px;left:20px;z-index:99999;' +
      'padding:16px 24px;font-size:18px;font-weight:bold;' +
      'background:#0067ac;color:white;border:none;border-radius:8px;' +
      'cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.3);';

    btn.onclick = function() {
      console.log('[VestMail-Late] 버튼 클릭');
      console.log('[VestMail-Late] window.opener:', window.opener);

      var html = document.body.innerHTML;
      console.log('[VestMail-Late] HTML 길이:', html.length);

      if (window.opener) {
        try {
          window.opener.postMessage({ type: 'VESTMAIL_DECRYPTED', html: html }, '${origin}');
          console.log('[VestMail-Late] postMessage 전송 완료');
          btn.innerText = '✓ 전송 완료!';
          btn.style.background = '#28a745';
          setTimeout(function() { window.close(); }, 2000);
        } catch(e) {
          console.error('[VestMail-Late] postMessage 오류:', e);
          alert('데이터 전송 오류: ' + e.message);
        }
      } else {
        console.error('[VestMail-Late] window.opener 없음');
        alert('원본 창을 찾을 수 없습니다.');
      }
    };

    document.body.appendChild(btn);
  }
})();
</script>
`;

  let result = html;

  // 맨 앞에 early script 주입 (가능한 빨리 실행되도록)
  if (result.includes('<head>')) {
    result = result.replace('<head>', '<head>' + earlyScript);
  } else if (result.includes('<html>')) {
    result = result.replace('<html>', '<html>' + earlyScript);
  } else if (result.includes('<!DOCTYPE') || result.includes('<!doctype')) {
    // DOCTYPE 다음에 주입
    result = result.replace(/(<!DOCTYPE[^>]*>|<!doctype[^>]*>)/i, '$1' + earlyScript);
  } else {
    // 맨 앞에 주입
    result = earlyScript + result;
  }

  // 맨 뒤에 late script 주입
  if (result.includes('</body>')) {
    result = result.replace('</body>', lateScript + '</body>');
  } else if (result.includes('</html>')) {
    result = result.replace('</html>', lateScript + '</html>');
  } else {
    result = result + lateScript;
  }

  return result;
}
