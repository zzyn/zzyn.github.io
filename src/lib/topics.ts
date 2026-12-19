// Topics for the materials map on the asks page: one row each. A material gets the topic
// whose keywords it matches best (title counts triple), unless it names one itself
// (Keystatic "topic" field) or src/data/topics.json overrides it by material id.

export type TopicId = 'ai' | 'eng' | 'biz' | 'dao' | 'mind' | 'hist' | 'other';

export const TOPICS: { id: TopicId; en: string; zh: string }[] = [
  { id: 'ai', en: 'AI', zh: 'AI 与大模型' },
  { id: 'eng', en: 'Engineering', zh: '工程与架构' },
  { id: 'biz', en: 'Business & growth', zh: '商业与增长' },
  { id: 'dao', en: 'Dao & the arts', zh: '道家与五术' },
  { id: 'mind', en: 'Mind & life', zh: '心智与人生' },
  { id: 'hist', en: 'History & letters', zh: '历史与人文' },
  { id: 'other', en: 'Other', zh: '其他' },
];

// checked in this order; ties go to the earlier topic
const KEYWORDS: [TopicId, string[]][] = [
  ['dao', ['道德经', '老子', '庄子', '黄帝', '内经', '周易', '易经', '易传', '八卦', '奇门', '遁甲', '风水', '堪舆', '命理', '八字', '四柱', '紫微', '斗数', '中医', '针灸', '经络', '本草', '伤寒', '金匮', '相术', '面相', '手相', '占卜', '六爻', '梅花易数', '太极', '内丹', '丹道', '气功', '导引', '阴阳', '五行', '术数', '道家', '黄老', '列子', '抱朴子', '参同契', '养生', 'tao', 'i ching']],
  ['ai', ['人工智能', '机器学习', '深度学习', '强化学习', '神经网络', '大模型', '语言模型', '自然语言', '推荐系统', '数据挖掘', '数据科学', '统计学习', '计算机视觉', '智能体', '知识图谱', 'ai', 'llm', 'gpt', 'transformer', 'nlp', 'machine learning', 'deep learning', 'reinforcement', 'neural', 'pytorch', 'tensorflow', 'agent', 'agents', 'prompt', 'rag', 'reasoning model', 'language model', 'data science', 'recommender', 'artificial intelligence', 'vllm']],
  ['eng', ['编程', '程序', '算法', '数据结构', '架构', '软件', '系统设计', '分布式', '数据库', '代码', '操作系统', '编译', '计算机', '设计模式', '重构', '微服务', '前端', '网络协议', '云原生', '工程师', 'c语言', 'java', 'python', 'golang', 'rust', 'c++', 'javascript', 'typescript', 'linux', 'kubernetes', 'docker', 'devops', 'sre', 'sql', 'redis', 'kafka', 'spark', 'hadoop', 'programming', 'software', 'system design', 'architecture', 'algorithms', 'database', 'distributed', 'engineering', 'unix', 'node.js', 'web', 'api', 'cloud', 'security', 'lisp', 'haskell', 'scala', 'ruby', 'erlang', 'emacs', 'vim', 'git', 'regex', '正则', 'clojure', 'sicp']],
  ['biz', ['商业', '管理', '营销', '增长', '创业', '产品', '投资', '经济', '金融', '财富', '品牌', '销售', '运营', '战略', '领导力', '企业', '公司', '市场', '理财', '股票', '交易', '谈判', '估值', '定价', '用户', '互联网', 'business', 'marketing', 'growth', 'startup', 'product', 'management', 'leadership', 'invest', 'economics', 'finance', 'sales', 'strategy', 'founder', 'customers', 'pricing', 'mom test', 'negotiation', 'sell', 'selling']],
  ['mind', ['心理', '哲学', '认知', '思维', '习惯', '人生', '幸福', '冥想', '正念', '情绪', '自我', '成长', '学习', '修行', '智慧', '意义', '禅', '佛', '心经', '金刚经', '王阳明', '心学', '斯多葛', '沟通', '关系', '教育', '育儿', 'psychology', 'philosophy', 'mind', 'habit', 'habits', 'thinking', 'happiness', 'meditation', 'stoic', 'learning']],
  ['hist', ['历史', '史记', '资治通鉴', '汉书', '三国', '王朝', '帝国', '战争', '文明', '传记', '政治', '社会', '文化', '小说', '文学', '诗', '散文', '艺术', '人类', '世界史', '中国史', '回忆录', '西游', '红楼', '水浒', '三国演义', 'history', 'biography', 'novel', 'empire', 'civilization', 'war', 'poetry']],
];

const latin = /^[a-z0-9.+ ]+$/;

function hits(text: string, word: string): number {
  if (!text) return 0;
  if (latin.test(word)) {
    const re = new RegExp(`(^|[^a-z0-9])${word.replace(/[.+]/g, '\\$&')}($|[^a-z0-9])`, 'g');
    return (text.match(re) ?? []).length;
  }
  return text.split(word).length - 1;
}

export function classify(title: string, body = ''): TopicId {
  const t = title.toLowerCase();
  const b = body.toLowerCase();
  let best: TopicId = 'other';
  let score = 0;
  for (const [id, words] of KEYWORDS) {
    let s = 0;
    for (const w of words) s += hits(t, w) * 3 + Math.min(hits(b, w), 3);
    if (s > score) { score = s; best = id; }
  }
  return best;
}
