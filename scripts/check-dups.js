const fs = require('fs');

async function check() {
  const res = await fetch('http://localhost:3000/api/transactions?type=expense&limit=1000');
  const json = await res.json();
  console.log('응답 구조:', Object.keys(json));
  const data = json.data || json.transactions || json;
  if (!Array.isArray(data)) {
    console.log('data가 배열이 아님:', typeof data);
    return;
  }
  const ids = data.map(t => t.id);
  const seen = new Set();
  const dups = [];

  for (const id of ids) {
    if (seen.has(id)) {
      dups.push(id);
    }
    seen.add(id);
  }

  console.log('총 거래 수:', ids.length);
  console.log('중복 ID 개수:', dups.length);
  if (dups.length > 0) {
    console.log('중복 ID:', dups);
  }
}

check().catch(console.error);
