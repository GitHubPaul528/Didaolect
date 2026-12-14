const JYUTPING_SYLLABLE_RE =
  /^(?:(?:b|p|m|f|d|t|n|l|g|k|ng|h|gw|kw|w|z|c|s|j)?(?:aa(?:[iu]|[mn]|ng|[ptk])?|a(?:[iu]|[mn]|ng|[ptk])|e(?:[iu]|[mn]|ng|[ptk])?|i(?:u|[mn]|ng|[ptk])?|o(?:[iu]|n|ng|[tk])?|oe(?:ng|[tk])?|eo[int]|u(?:i|n|ng|[tk])?|yu[nt]?)|m|ng)[1-6]$/;

const TAILO_SYLLABLE_RE =
  /^(?:p|ph|m|b|t|th|n|l|k|kh|ng|g|ts|tsh|s|j|h)?(?:(?:[aeiou]|oo|ng|m)+(?:nn)?(?:m|n|ng|p|t|k|h)?)[1234578]$/;

const HAN_CHAR_RE = /\p{Script=Han}/gu;
const PUNCT_ONLY_RE = /^[\p{P}\p{S}\s]+$/u;
const HAS_PUNCT_RE = /[\p{P}\p{S}]/u;

export function validatePhoneticSyllable(language, phonetic) {
  if (typeof phonetic !== 'string' || !phonetic.trim()) {
    return '汉字缺少注音';
  }
  if (/\s/.test(phonetic)) {
    return `单字注音不能包含空格或多个音节 (${phonetic})`;
  }

  if (language === '粤语') {
    if (!JYUTPING_SYLLABLE_RE.test(phonetic)) {
      return `非法粤拼格式 (${phonetic})`;
    }
    const tone = phonetic.slice(-1);
    const isChecked = /[ptk][1-6]$/.test(phonetic);
    if (isChecked && (tone === '4' || tone === '5')) {
      return `粤语入声 (-p/-t/-k) 不能标 4 或 5 调 (${phonetic})`;
    }
    return null;
  }

  if (language === '闽南语') {
    const normalized = phonetic.toLowerCase();
    if (!TAILO_SYLLABLE_RE.test(normalized)) {
      return `非法台罗格式 (${phonetic})`;
    }
    const tone = normalized.slice(-1);
    const isChecked = /[ptkh][1234578]$/.test(normalized);
    if (isChecked && tone !== '4' && tone !== '8') {
      return `台罗入声 (-p/-t/-k/-h) 必须标 4 或 8 调 (${phonetic})`;
    }
    if (!isChecked && (tone === '4' || tone === '8')) {
      return `台罗舒声不能标 4 或 8 调 (${phonetic})`;
    }
    return null;
  }

  return null;
}

export function validateTokenAlignment(language, token) {
  const issues = [];
  const text = typeof token?.text === 'string' ? token.text : '';
  const phonetic = typeof token?.phonetic === 'string' ? token.phonetic : '';
  const near = typeof token?.near === 'string' ? token.near : '';

  const hanMatches = text.match(HAN_CHAR_RE) || [];

  if (hanMatches.length > 1) {
    issues.push(`多字粘连 ("${text}")：必须拆分为一字一 token`);
    return issues;
  }

  if (hanMatches.length === 1) {
    if (HAS_PUNCT_RE.test(text)) {
      issues.push(`汉字与标点混在同一 token ("${text}")：请将标点单独拆出`);
    }
    const phoneticError = validatePhoneticSyllable(language, phonetic);
    if (phoneticError) {
      issues.push(`"${text}" ${phoneticError}`);
    }
    if (!near.trim()) {
      issues.push(`"${text}" 缺少普通话近音 (near)`);
    }
    return issues;
  }

  if (PUNCT_ONLY_RE.test(text)) {
    if (phonetic.trim() !== '' || near.trim() !== '') {
      issues.push(`标点 "${text}" 的 phonetic 与 near 必须留空`);
    }
  }

  return issues;
}

export function verifySourceTextAlignment(lines, sourceTextOrLines) {
  const expectedLines = Array.isArray(sourceTextOrLines)
    ? sourceTextOrLines.map(line => String(line).trim()).filter(Boolean)
    : String(sourceTextOrLines)
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);

  if (expectedLines.length !== lines.length) {
    return `原歌词共 ${expectedLines.length} 行，但标注拆分出 ${lines.length} 行，请检查是否漏行或多行`;
  }

  const normalize = value => value.replace(/\s+/g, '');
  for (let i = 0; i < expectedLines.length; i += 1) {
    const reconstructed = lines[i].tokens.map(token => token.text).join('');
    if (normalize(expectedLines[i]) !== normalize(reconstructed)) {
      return `第 ${i + 1} 行原歌词与拆分字词不一致：原文「${expectedLines[i]}」 vs 拼回「${reconstructed}」`;
    }
  }

  return null;
}
