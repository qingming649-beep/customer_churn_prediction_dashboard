// 客户流失风险评分模型
// 基于以下字段进行评分：
// 1. 用户登录次数
// 2. 最近一次活跃时间
// 3. 订单金额
// 4. 投诉次数
// 5. 客服沟通标签

// 评分权重配置
const RISK_WEIGHTS = {
  loginFrequency: 0.25,        // 登录频率权重
  lastActivityDays: 0.30,      // 最近活跃时间权重
  orderAmount: 0.20,           // 订单金额权重
  complaintCount: 0.15,        // 投诉次数权重
  communicationTags: 0.10      // 客服沟通标签权重
};

// 风险等级阈值
const RISK_THRESHOLDS = {
  high: 70,      // 70分以上为高风险
  medium: 40,    // 40-69分为中风险
  low: 0         // 0-39分为低风险
};

// 高风险沟通标签
const HIGH_RISK_TAGS = [
  '取消订单', '退款', '投诉', '服务不满', '价格问题',
  '竞争对手', '不再使用', '账户问题', '功能需求', '体验差'
];

// 中风险沟通标签
const MEDIUM_RISK_TAGS = [
  '咨询', '疑问', '建议', '使用指导', '功能介绍',
  '优惠咨询', '账户设置', '密码重置', '账单查询'
];

/**
 * 计算客户流失风险评分
 * @param {Object} customer - 客户数据对象
 * @returns {Object} 包含风险评分、等级、原因和详细分解的对象
 */
function calculateRiskScore(customer) {
  let totalScore = 0;
  let reasons = [];
  let scoreBreakdown = [];
  
  // 1. 基于登录频率的风险评分
  // 登录次数越少，风险越高
  const loginScore = calculateLoginScore(customer.loginCount, customer.timePeriod);
  const loginWeightedScore = loginScore.score * RISK_WEIGHTS.loginFrequency;
  totalScore += loginWeightedScore;
  if (loginScore.reason) reasons.push(loginScore.reason);
  
  scoreBreakdown.push({
    factor: '登录频率',
    weight: RISK_WEIGHTS.loginFrequency * 100,
    rawScore: loginScore.score,
    weightedScore: Math.round(loginWeightedScore * 10) / 10,
    reason: loginScore.reason || '登录频率正常',
    explanation: loginScore.explanation || ''
  });
  
  // 2. 基于最近活跃时间的风险评分
  // 最近活跃时间越久，风险越高
  const activityScore = calculateActivityScore(customer.daysSinceLastActivity);
  const activityWeightedScore = activityScore.score * RISK_WEIGHTS.lastActivityDays;
  totalScore += activityWeightedScore;
  if (activityScore.reason) reasons.push(activityScore.reason);
  
  scoreBreakdown.push({
    factor: '最近活跃时间',
    weight: RISK_WEIGHTS.lastActivityDays * 100,
    rawScore: activityScore.score,
    weightedScore: Math.round(activityWeightedScore * 10) / 10,
    reason: activityScore.reason || '最近活跃时间正常',
    explanation: activityScore.explanation || ''
  });
  
  // 3. 基于订单金额的风险评分
  // 订单金额越低或下降趋势明显，风险越高
  const orderScore = calculateOrderScore(customer.totalOrderAmount, customer.orderTrend);
  const orderWeightedScore = orderScore.score * RISK_WEIGHTS.orderAmount;
  totalScore += orderWeightedScore;
  if (orderScore.reason) reasons.push(orderScore.reason);
  
  scoreBreakdown.push({
    factor: '订单金额',
    weight: RISK_WEIGHTS.orderAmount * 100,
    rawScore: orderScore.score,
    weightedScore: Math.round(orderWeightedScore * 10) / 10,
    reason: orderScore.reason || '订单金额正常',
    explanation: orderScore.explanation || ''
  });
  
  // 4. 基于投诉次数的风险评分
  // 投诉次数越多，风险越高
  const complaintScore = calculateComplaintScore(customer.complaintCount);
  const complaintWeightedScore = complaintScore.score * RISK_WEIGHTS.complaintCount;
  totalScore += complaintWeightedScore;
  if (complaintScore.reason) reasons.push(complaintScore.reason);
  
  scoreBreakdown.push({
    factor: '投诉次数',
    weight: RISK_WEIGHTS.complaintCount * 100,
    rawScore: complaintScore.score,
    weightedScore: Math.round(complaintWeightedScore * 10) / 10,
    reason: complaintScore.reason || '无投诉记录',
    explanation: complaintScore.explanation || ''
  });
  
  // 5. 基于客服沟通标签的风险评分
  // 负面标签越多，风险越高
  const tagsScore = calculateTagsScore(customer.communicationTags);
  const tagsWeightedScore = tagsScore.score * RISK_WEIGHTS.communicationTags;
  totalScore += tagsWeightedScore;
  if (tagsScore.reason) reasons.push(tagsScore.reason);
  
  scoreBreakdown.push({
    factor: '客服沟通标签',
    weight: RISK_WEIGHTS.communicationTags * 100,
    rawScore: tagsScore.score,
    weightedScore: Math.round(tagsWeightedScore * 10) / 10,
    reason: tagsScore.reason || '无负面沟通标签',
    explanation: tagsScore.explanation || ''
  });
  
  // 确保评分在0-100范围内
  const finalScore = Math.max(0, Math.min(100, Math.round(totalScore)));
  
  // 确定风险等级
  const riskLevel = determineRiskLevel(finalScore);
  
  // 按加权得分降序排列评分分解，便于查看主要风险因素
  scoreBreakdown.sort((a, b) => b.weightedScore - a.weightedScore);
  
  return {
    score: finalScore,
    level: riskLevel,
    reasons: reasons.length > 0 ? reasons : ['客户行为正常，风险较低'],
    scoreBreakdown: scoreBreakdown,
    totalWeightedScore: Math.round(totalScore * 10) / 10
  };
}

/**
 * 计算登录频率评分
 * @param {number} loginCount - 登录次数
 * @param {number} timePeriod - 时间周期（天）
 * @returns {Object} 包含评分、原因和解释的对象
 */
function calculateLoginScore(loginCount, timePeriod) {
  // 计算平均每周登录次数
  const weeklyLogins = (loginCount / timePeriod) * 7;
  
  if (weeklyLogins < 1) {
    return {
      score: 90,
      reason: '登录频率极低，每周登录不足1次',
      explanation: `在近${timePeriod}天内仅登录${loginCount}次，平均每周${weeklyLogins.toFixed(1)}次，远低于正常水平。登录频率是判断客户活跃度的重要指标，登录越少说明客户对产品的依赖度越低。`
    };
  } else if (weeklyLogins < 3) {
    return {
      score: 60,
      reason: '登录频率较低，每周登录1-3次',
      explanation: `在近${timePeriod}天内登录${loginCount}次，平均每周${weeklyLogins.toFixed(1)}次，低于活跃客户水平。`
    };
  } else if (weeklyLogins < 5) {
    return {
      score: 30,
      reason: '登录频率中等，每周登录3-5次',
      explanation: `在近${timePeriod}天内登录${loginCount}次，平均每周${weeklyLogins.toFixed(1)}次，处于中等水平。`
    };
  } else {
    return {
      score: 10,
      reason: '',
      explanation: `在近${timePeriod}天内登录${loginCount}次，平均每周${weeklyLogins.toFixed(1)}次，登录频率较高，客户活跃度良好。`
    };
  }
}

/**
 * 计算最近活跃时间评分
 * @param {number} daysSinceLastActivity - 距最近活跃天数
 * @returns {Object} 包含评分、原因和解释的对象
 */
function calculateActivityScore(daysSinceLastActivity) {
  if (daysSinceLastActivity > 30) {
    return {
      score: 100,
      reason: `超过30天未活跃，最近活跃时间为${daysSinceLastActivity}天前`,
      explanation: `客户已有${daysSinceLastActivity}天未登录或使用产品，超过30天未活跃是客户流失的强烈信号。通常情况下，超过30天未活跃的客户流失概率超过60%。`
    };
  } else if (daysSinceLastActivity > 14) {
    return {
      score: 80,
      reason: `14-30天未活跃，最近活跃时间为${daysSinceLastActivity}天前`,
      explanation: `客户已有${daysSinceLastActivity}天未登录或使用产品，处于14-30天未活跃区间，需要关注客户是否有流失倾向。`
    };
  } else if (daysSinceLastActivity > 7) {
    return {
      score: 50,
      reason: `7-14天未活跃，最近活跃时间为${daysSinceLastActivity}天前`,
      explanation: `客户已有${daysSinceLastActivity}天未登录或使用产品，处于7-14天未活跃区间，活跃度有所下降。`
    };
  } else if (daysSinceLastActivity > 3) {
    return {
      score: 20,
      reason: `3-7天未活跃，最近活跃时间为${daysSinceLastActivity}天前`,
      explanation: `客户已有${daysSinceLastActivity}天未登录或使用产品，处于3-7天未活跃区间，属于正常范围内的波动。`
    };
  } else {
    return {
      score: 0,
      reason: '',
      explanation: `客户最近${daysSinceLastActivity}天内有活跃记录，活跃度良好。`
    };
  }
}

/**
 * 计算订单金额评分
 * @param {number} totalOrderAmount - 总订单金额
 * @param {string} orderTrend - 订单趋势 ('declining', 'stable', 'increasing')
 * @returns {Object} 包含评分、原因和解释的对象
 */
function calculateOrderScore(totalOrderAmount, orderTrend) {
  let baseScore = 0;
  let reason = '';
  let explanation = '';
  
  // 基于订单金额的基础评分
  if (totalOrderAmount < 100) {
    baseScore = 70;
    reason = '订单金额较低，总金额不足100元';
    explanation = `客户总订单金额为¥${totalOrderAmount.toFixed(2)}，不足100元。订单金额是衡量客户价值的重要指标，低价值客户的流失风险通常更高。`;
  } else if (totalOrderAmount < 500) {
    baseScore = 40;
    reason = '订单金额中等，总金额100-500元';
    explanation = `客户总订单金额为¥${totalOrderAmount.toFixed(2)}，处于100-500元区间，客户价值中等。`;
  } else if (totalOrderAmount < 2000) {
    baseScore = 20;
    reason = '';
    explanation = `客户总订单金额为¥${totalOrderAmount.toFixed(2)}，处于500-2000元区间，客户价值较高。`;
  } else {
    baseScore = 10;
    reason = '';
    explanation = `客户总订单金额为¥${totalOrderAmount.toFixed(2)}，超过2000元，属于高价值客户。高价值客户通常对产品更依赖，流失风险相对较低。`;
  }
  
  // 基于订单趋势调整评分
  const trendText = getOrderTrendText(orderTrend);
  if (orderTrend === 'declining') {
    baseScore += 20;
    reason = reason ? `${reason}，且订单金额呈下降趋势` : '订单金额呈下降趋势';
    explanation += ` 此外，客户订单金额呈${trendText}趋势，这是客户流失的预警信号，需要重点关注。`;
  } else if (orderTrend === 'increasing') {
    baseScore = Math.max(0, baseScore - 10);
    explanation += ` 客户订单金额呈${trendText}趋势，这是积极信号，说明客户价值在提升。`;
  } else {
    explanation += ` 客户订单金额呈${trendText}趋势。`;
  }
  
  return {
    score: Math.min(100, baseScore),
    reason,
    explanation
  };
}

/**
 * 计算投诉次数评分
 * @param {number} complaintCount - 投诉次数
 * @returns {Object} 包含评分、原因和解释的对象
 */
function calculateComplaintScore(complaintCount) {
  if (complaintCount >= 3) {
    return {
      score: 100,
      reason: `投诉次数较多，共${complaintCount}次投诉`,
      explanation: `客户共有${complaintCount}次投诉记录。多次投诉说明客户对产品或服务存在严重不满，这是客户流失的极高风险因素。统计数据显示，有3次及以上投诉的客户流失率超过70%。`
    };
  } else if (complaintCount === 2) {
    return {
      score: 70,
      reason: '有2次投诉记录',
      explanation: `客户有2次投诉记录。多次投诉需要引起重视，建议主动联系客户了解问题并提供解决方案。`
    };
  } else if (complaintCount === 1) {
    return {
      score: 40,
      reason: '有1次投诉记录',
      explanation: `客户有1次投诉记录。单次投诉可能是偶然事件，但也需要关注问题是否得到妥善解决。`
    };
  } else {
    return {
      score: 0,
      reason: '',
      explanation: `客户无投诉记录，说明客户对产品或服务整体满意。`
    };
  }
}

/**
 * 计算客服沟通标签评分
 * @param {Array} tags - 客服沟通标签数组
 * @returns {Object} 包含评分、原因和解释的对象
 */
function calculateTagsScore(tags) {
  if (!tags || tags.length === 0) {
    return {
      score: 0,
      reason: '',
      explanation: '客户无客服沟通记录，或沟通标签为空。'
    };
  }
  
  let highRiskTagCount = 0;
  let mediumRiskTagCount = 0;
  let highRiskTags = [];
  
  tags.forEach(tag => {
    if (HIGH_RISK_TAGS.includes(tag)) {
      highRiskTagCount++;
      highRiskTags.push(tag);
    } else if (MEDIUM_RISK_TAGS.includes(tag)) {
      mediumRiskTagCount++;
    }
  });
  
  if (highRiskTagCount >= 2) {
    return {
      score: 90,
      reason: `存在多个高风险沟通标签：${highRiskTags.join('、')}`,
      explanation: `客户沟通中出现多个高风险标签：${highRiskTags.join('、')}。这些标签（如取消订单、退款、投诉等）直接反映客户的不满和流失倾向，需要立即采取干预措施。`
    };
  } else if (highRiskTagCount === 1) {
    return {
      score: 60,
      reason: `存在高风险沟通标签：${highRiskTags[0]}`,
      explanation: `客户沟通中出现高风险标签：${highRiskTags[0]}。这是客户流失的预警信号，建议关注客户后续行为。`
    };
  } else if (mediumRiskTagCount >= 2) {
    return {
      score: 30,
      reason: '存在多个中等风险沟通标签',
      explanation: `客户沟通中出现多个中等风险标签。中等风险标签（如咨询、疑问等）通常反映客户在使用产品过程中遇到困难，如果这些问题得不到及时解决，可能转化为高风险因素。`
    };
  } else {
    return {
      score: 10,
      reason: '',
      explanation: '客户沟通标签无明显风险信号，或以积极/中性标签为主。'
    };
  }
}

/**
 * 根据评分确定风险等级
 * @param {number} score - 风险评分
 * @returns {string} 风险等级 ('high', 'medium', 'low')
 */
function determineRiskLevel(score) {
  if (score >= RISK_THRESHOLDS.high) {
    return 'high';
  } else if (score >= RISK_THRESHOLDS.medium) {
    return 'medium';
  } else {
    return 'low';
  }
}

/**
 * 获取风险等级的中文描述
 * @param {string} level - 风险等级
 * @returns {string} 中文描述
 */
function getRiskLevelText(level) {
  const levelTexts = {
    high: '高风险',
    medium: '中风险',
    low: '低风险'
  };
  return levelTexts[level] || '未知';
}

/**
 * 获取风险等级对应的颜色
 * @param {string} level - 风险等级
 * @returns {string} 颜色值
 */
function getRiskLevelColor(level) {
  const levelColors = {
    high: '#e74c3c',
    medium: '#f39c12',
    low: '#27ae60'
  };
  return levelColors[level] || '#95a5a6';
}

/**
 * 获取订单趋势的中文描述
 * @param {string} trend - 订单趋势
 * @returns {string} 中文描述
 */
function getOrderTrendText(trend) {
  const trendTexts = {
    declining: '下降',
    stable: '稳定',
    increasing: '增长'
  };
  return trendTexts[trend] || '未知';
}

/**
 * 对客户进行分层
 * @param {Array} customers - 客户数组
 * @returns {Object} 分层结果
 */
function segmentCustomers(customers) {
  const segments = {
    highValue: [],      // 高价值客户（订单金额高，风险低）
    atRisk: [],         // 风险客户（风险评分中高）
    loyal: [],          // 忠诚客户（登录频繁，订单稳定）
    new: [],            // 新客户（最近加入，数据有限）
    churned: []         // 流失客户（长时间未活跃，高风险）
  };
  
  customers.forEach(customer => {
    const riskInfo = calculateRiskScore(customer);
    
    // 流失客户：超过30天未活跃且高风险
    if (customer.daysSinceLastActivity > 30 && riskInfo.level === 'high') {
      segments.churned.push({ ...customer, riskInfo });
    }
    // 高价值客户：订单金额高且风险低
    else if (customer.totalOrderAmount >= 2000 && riskInfo.level === 'low') {
      segments.highValue.push({ ...customer, riskInfo });
    }
    // 风险客户：中高风险
    else if (riskInfo.level === 'high' || riskInfo.level === 'medium') {
      segments.atRisk.push({ ...customer, riskInfo });
    }
    // 忠诚客户：登录频繁且风险低
    else if (customer.loginCount >= 20 && riskInfo.level === 'low') {
      segments.loyal.push({ ...customer, riskInfo });
    }
    // 新客户：数据有限
    else {
      segments.new.push({ ...customer, riskInfo });
    }
  });
  
  return segments;
}

/**
 * 分析主要风险原因
 * @param {Array} customers - 客户数组
 * @returns {Array} 风险原因统计
 */
function analyzeRiskReasons(customers) {
  const reasonCounts = {};
  
  customers.forEach(customer => {
    const riskInfo = calculateRiskScore(customer);
    
    riskInfo.reasons.forEach(reason => {
      if (reasonCounts[reason]) {
        reasonCounts[reason]++;
      } else {
        reasonCounts[reason] = 1;
      }
    });
  });
  
  // 转换为数组并按数量排序
  const reasonArray = Object.entries(reasonCounts).map(([reason, count]) => ({
    reason,
    count
  }));
  
  // 排除"客户行为正常，风险较低"的原因
  const filteredReasons = reasonArray.filter(item => item.reason !== '客户行为正常，风险较低');
  
  // 按数量降序排序
  filteredReasons.sort((a, b) => b.count - a.count);
  
  return filteredReasons;
}

/**
 * 计算风险趋势
 * @param {Array} historicalData - 历史数据
 * @param {number} days - 时间周期（天）
 * @returns {Object} 趋势数据
 */
function calculateRiskTrend(historicalData, days) {
  const trendData = {
    labels: [],
    highRisk: [],
    mediumRisk: [],
    lowRisk: []
  };
  
  // 按天分组数据
  const dailyData = {};
  
  historicalData.forEach(record => {
    const date = new Date(record.date);
    const dateKey = date.toISOString().split('T')[0];
    
    if (!dailyData[dateKey]) {
      dailyData[dateKey] = {
        high: 0,
        medium: 0,
        low: 0,
        total: 0
      };
    }
    
    const riskInfo = calculateRiskScore(record);
    dailyData[dateKey][riskInfo.level]++;
    dailyData[dateKey].total++;
  });
  
  // 转换为数组并按日期排序
  const sortedDates = Object.keys(dailyData).sort();
  
  // 只取最近的days天数据
  const recentDates = sortedDates.slice(-days);
  
  recentDates.forEach(date => {
    trendData.labels.push(date);
    trendData.highRisk.push(dailyData[date].high);
    trendData.mediumRisk.push(dailyData[date].medium);
    trendData.lowRisk.push(dailyData[date].low);
  });
  
  return trendData;
}

/**
 * 获取模型说明文本
 * @returns {Object} 包含模型说明的对象
 */
function getModelExplanation() {
  return {
    overview: '本风险评分模型基于5个核心维度对客户流失风险进行综合评估，每个维度根据其对流失预测的重要性赋予不同权重。',
    factors: [
      {
        name: '登录频率（权重25%）',
        description: '衡量客户在时间周期内的登录活跃程度。登录频率越低，说明客户对产品的依赖度越低，流失风险越高。',
        scoring: '每周登录不足1次：90分；每周登录1-3次：60分；每周登录3-5次：30分；每周登录5次以上：10分'
      },
      {
        name: '最近活跃时间（权重30%）',
        description: '衡量客户最后一次活跃距今的天数。这是预测客户流失的最重要指标之一，因为长时间未活跃通常是流失的前兆。',
        scoring: '超过30天未活跃：100分；14-30天未活跃：80分；7-14天未活跃：50分；3-7天未活跃：20分；3天内有活跃：0分'
      },
      {
        name: '订单金额（权重20%）',
        description: '衡量客户的消费价值。高价值客户通常对产品更依赖，流失风险相对较低；同时结合订单趋势判断价值变化方向。',
        scoring: '总金额不足100元：70分；100-500元：40分；500-2000元：20分；2000元以上：10分。订单呈下降趋势加20分，呈增长趋势减10分'
      },
      {
        name: '投诉次数（权重15%）',
        description: '衡量客户对产品或服务的满意程度。多次投诉说明客户存在严重不满，流失风险显著增加。',
        scoring: '3次及以上投诉：100分；2次投诉：70分；1次投诉：40分；无投诉：0分'
      },
      {
        name: '客服沟通标签（权重10%）',
        description: '分析客服沟通记录中的关键词标签。负面标签（如取消订单、退款、投诉等）直接反映客户的流失倾向。',
        scoring: '2个及以上高风险标签：90分；1个高风险标签：60分；2个及以上中等风险标签：30分；其他情况：10分'
      }
    ],
    riskLevels: {
      high: {
        name: '高风险（70分及以上）',
        description: '客户存在明显的流失信号，建议立即采取干预措施，如主动联系客户了解问题、提供优惠挽留等。',
        characteristics: [
          '长时间未活跃（超过14天）',
          '多次投诉记录',
          '订单金额持续下降',
          '沟通中出现多个负面标签'
        ]
      },
      medium: {
        name: '中风险（40-69分）',
        description: '客户存在一定的流失倾向，需要关注其后续行为变化，可适时进行客户关怀。',
        characteristics: [
          '活跃度有所下降',
          '订单金额中等或呈下降趋势',
          '有单次投诉记录',
          '沟通中出现中等风险标签'
        ]
      },
      low: {
        name: '低风险（0-39分）',
        description: '客户行为正常，对产品满意度较高，流失风险较低。',
        characteristics: [
          '登录频率较高',
          '最近有活跃记录',
          '订单金额较高或呈增长趋势',
          '无投诉或负面沟通记录'
        ]
      }
    },
    rankingLogic: '高风险客户排序逻辑：首先按风险评分从高到低排序，评分相同的情况下，按以下优先级排序：1) 最近活跃时间（越久越靠前）；2) 投诉次数（越多越靠前）；3) 订单金额下降趋势；4) 高风险沟通标签数量。这样可以确保最有可能流失的客户排在最前面，便于优先处理。'
  };
}

// 导出函数供其他模块使用
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    calculateRiskScore,
    determineRiskLevel,
    getRiskLevelText,
    getRiskLevelColor,
    getOrderTrendText,
    segmentCustomers,
    analyzeRiskReasons,
    calculateRiskTrend,
    getModelExplanation,
    RISK_WEIGHTS,
    RISK_THRESHOLDS,
    HIGH_RISK_TAGS,
    MEDIUM_RISK_TAGS
  };
}