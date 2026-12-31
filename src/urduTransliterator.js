// Accurate Urdu Script to Roman Urdu Transliterator
const charMap = {
  'آ': 'aa', 'ا': 'a', 'أ': 'a', 'إ': 'i', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ٹ': 't',
  'ث': 's', 'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ڈ': 'd', 'ذ': 'z',
  'ر': 'r', 'ڑ': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'z',
  'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ک': 'k', 'گ': 'g',
  'ل': 'l', 'م': 'm', 'ن': 'n', 'ں': 'n', 'و': 'o', 'ؤ': 'o', 'ہ': 'h', 'ھ': 'h',
  'ۃ': 't', 'ء': '', 'ی': 'i', 'ئ': 'i', 'ے': 'e',
  'َ': 'a', 'ِ': 'i', 'ُ': 'u', 'ّ': '', 'ْ': '', 'ٰ': 'a',
  '؟': '?', '۔': '.', '،': ',', '؛': ';',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9'
};

const commonWordFixes = {
  'میں': 'main',
  'ہے': 'hai',
  'ہیں': 'hain',
  'ہوں': 'hoon',
  'ہو': 'ho',
  'اور': 'aur',
  'کا': 'ka',
  'کی': 'ki',
  'کے': 'ke',
  'کو': 'ko',
  'سے': 'se',
  'نے': 'ne',
  'پر': 'par',
  'یہ': 'yeh',
  'وہ': 'woh',
  'کیا': 'kya',
  'کیسے': 'kaise',
  'کیسی': 'kaisi',
  'کیسا': 'kaisa',
  'ٹھیک': 'theek',
  'اچھا': 'achha',
  'شکریہ': 'shukriya',
  'السلام': 'Assalam',
  'علیکم': 'Alaikum',
  'اللہ': 'Allah',
  'حافظ': 'Hafiz',
  'نہیں': 'nahi',
  'جی': 'ji',
  'ہاں': 'haan',
  'ابھی': 'abhi',
  'آج': 'aaj',
  'کل': 'kal',
  'تم': 'tum',
  'آپ': 'aap',
  'ہم': 'hum',
  'میرا': 'mera',
  'میری': 'meri',
  'میرے': 'mere',
  'تمہارا': 'tumhara',
  'آپکا': 'aapka',
  'بات': 'baat',
  'کام': 'kaam',
  'وقت': 'waqt',
  'پانی': 'paani',
  'کھانا': 'khana',
  'گھر': 'ghar',
  'بھائی': 'bhai',
  'ماموں': 'mamu',
  'دوست': 'dost',
  'محبت': 'mohabbat',
  'زندگی': 'zindagi',
  'خوش': 'khush',
  'سناؤ': 'sunao',
  'حال': 'haal'
};

export function urduToRoman(urduText) {
  if (!urduText) return '';

  return urduText
    .split(/(\s+)/)
    .map((token) => {
      if (/^\s+$/.test(token)) return token;

      const clean = token.replace(/[؟۔،؛!?,."']/g, '');
      const punct = token.slice(clean.length);

      if (commonWordFixes[clean]) {
        return commonWordFixes[clean] + punct;
      }

      let result = '';
      for (let i = 0; i < clean.length; i++) {
        const ch = clean[i];
        const next = clean[i + 1];

        if (next === 'ھ' && charMap[ch]) {
          result += charMap[ch] + 'h';
          i++;
          continue;
        }

        if (i === 0 && ch === 'ا') {
          result += 'a';
        } else if (i === clean.length - 1 && ch === 'ہ') {
          result += 'a';
        } else if (ch === 'و' && i > 0 && i < clean.length - 1) {
          result += 'o';
        } else if (ch === 'ی' && i > 0 && i < clean.length - 1) {
          result += 'ee';
        } else {
          result += charMap[ch] !== undefined ? charMap[ch] : ch;
        }
      }

      result = result.replace(/aa+/g, 'aa').replace(/ee+/g, 'ee').replace(/oo+/g, 'oo');
      return result + punct;
    })
    .join('');
}
