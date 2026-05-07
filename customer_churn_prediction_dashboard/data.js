// 模拟客户数据生成模块
// 生成包含以下字段的客户数据：
// 1. 用户登录次数
// 2. 最近一次活跃时间
// 3. 订单金额
// 4. 投诉次数
// 5. 客服沟通标签

// 所有可能的客服沟通标签
const ALL_TAGS = [
  // 高风险标签
  '取消订单', '退款', '投诉', '服务不满', '价格问题',
  '竞争对手', '不再使用', '账户问题', '功能需求', '体验差',
  // 中风险标签
  '咨询', '疑问', '建议', '使用指导', '功能介绍',
  '优惠咨询', '账户设置', '密码重置', '账单查询',
  // 低风险标签
  '产品使用', '技术支持', '新功能', '活动参与', '会员咨询'
];

// 客户姓名池
const CUSTOMER_NAMES = [
  '张三', '李四', '王五', '赵六', '钱七', '孙八', '周九', '吴十',
  '郑十一', '王十二', '冯十三', '陈十四', '褚十五', '卫十六', '蒋十七', '沈十八',
  '韩十九', '杨二十', '朱二十一', '秦二十二', '尤二十三', '许二十四', '何二十五', '吕二十六',
  '施二十七', '张二十八', '孔二十九', '曹三十', '严三十一', '华三十二', '金三十三', '魏三十四',
  '陶三十五', '姜三十六', '戚三十七', '谢三十八', '邹三十九', '喻四十', '柏四十一', '水四十二',
  '窦四十三', '章四十四', '云四十五', '苏四十六', '潘四十七', '葛四十八', '奚四十九', '范五十',
  '彭五十一', '郎五十二', '鲁五十三', '韦五十四', '昌五十五', '马五十六', '苗五十七', '凤五十八',
  '花五十九', '方六十', '俞六十一', '任六十二', '袁六十三', '柳六十四', '酆六十五', '鲍六十六'
];

/**
 * 生成随机数
 * @param {number} min - 最小值
 * @param {number} max - 最大值
 * @returns {number} 随机数
 */
function getRandomNumber(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * 生成随机浮点数
 * @param {number} min - 最小值
 * @param {number} max - 最大值
 * @param {number} decimals - 小数位数
 * @returns {number} 随机浮点数
 */
function getRandomFloat(min, max, decimals = 2) {
  return parseFloat((Math.random() * (max - min) + min).toFixed(decimals));
}

/**
 * 从数组中随机选择元素
 * @param {Array} array - 源数组
 * @param {number} count - 选择数量
 * @returns {Array} 选择的元素数组
 */
function getRandomElements(array, count) {
  const shuffled = [...array].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

/**
 * 生成订单趋势
 * @returns {string} 订单趋势 ('declining', 'stable', 'increasing')
 */
function getOrderTrend() {
  const trends = ['declining', 'stable', 'increasing'];
  const weights = [0.3, 0.5, 0.2]; // 30%下降, 50%稳定, 20%增长
  
  const random = Math.random();
  let cumulative = 0;
  
  for (let i = 0; i < trends.length; i++) {
    cumulative += weights[i];
    if (random <= cumulative) {
      return trends[i];
    }
  }
  
  return 'stable';
}

/**
 * 生成单个客户数据
 * @param {number} index - 客户索引
 * @param {number} timePeriod - 时间周期（天）
 * @returns {Object} 客户数据对象
 */
function generateCustomer(index, timePeriod = 30) {
  // 生成不同风险特征的客户
  const riskProfile = Math.random();
  
  let loginCount, daysSinceLastActivity, totalOrderAmount, complaintCount, communicationTags;
  
  if (riskProfile < 0.2) {
    // 高风险客户特征
    loginCount = getRandomNumber(0, 5);
    daysSinceLastActivity = getRandomNumber(15, 60);
    totalOrderAmount = getRandomFloat(0, 200);
    complaintCount = getRandomNumber(1, 4);
    communicationTags = getRandomElements(
      ALL_TAGS.filter(tag => [
        '取消订单', '退款', '投诉', '服务不满', '价格问题',
        '竞争对手', '不再使用', '账户问题', '体验差'
      ].includes(tag)),
      getRandomNumber(1, 3)
    );
  } else if (riskProfile < 0.5) {
    // 中风险客户特征
    loginCount = getRandomNumber(3, 15);
    daysSinceLastActivity = getRandomNumber(5, 20);
    totalOrderAmount = getRandomFloat(100, 800);
    complaintCount = getRandomNumber(0, 2);
    communicationTags = getRandomElements(
      ALL_TAGS.filter(tag => [
        '咨询', '疑问', '建议', '使用指导', '功能介绍',
        '优惠咨询', '账户设置', '密码重置', '账单查询'
      ].includes(tag)),
      getRandomNumber(0, 2)
    );
  } else {
    // 低风险客户特征
    loginCount = getRandomNumber(10, 50);
    daysSinceLastActivity = getRandomNumber(0, 7);
    totalOrderAmount = getRandomFloat(300, 5000);
    complaintCount = getRandomNumber(0, 1);
    communicationTags = getRandomElements(
      ALL_TAGS.filter(tag => [
        '产品使用', '技术支持', '新功能', '活动参与', '会员咨询'
      ].includes(tag)),
      getRandomNumber(0, 2)
    );
  }
  
  return {
    id: `CUST${String(index).padStart(5, '0')}`,
    name: CUSTOMER_NAMES[index % CUSTOMER_NAMES.length] + (Math.floor(index / CUSTOMER_NAMES.length) > 0 ? Math.floor(index / CUSTOMER_NAMES.length) : ''),
    loginCount,
    daysSinceLastActivity,
    totalOrderAmount,
    orderTrend: getOrderTrend(),
    complaintCount,
    communicationTags,
    timePeriod,
    lastActivityDate: new Date(Date.now() - daysSinceLastActivity * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    joinDate: new Date(Date.now() - getRandomNumber(30, 365) * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    averageOrderValue: totalOrderAmount > 0 ? getRandomFloat(totalOrderAmount / 10, totalOrderAmount / 2) : 0,
    orderCount: getRandomNumber(1, Math.max(1, Math.floor(totalOrderAmount / 100)))
  };
}

/**
 * 生成一批客户数据
 * @param {number} count - 客户数量
 * @param {number} timePeriod - 时间周期（天）
 * @returns {Array} 客户数据数组
 */
function generateCustomers(count = 100, timePeriod = 30) {
  const customers = [];
  
  for (let i = 0; i < count; i++) {
    customers.push(generateCustomer(i, timePeriod));
  }
  
  return customers;
}

/**
 * 生成历史数据用于趋势分析
 * @param {number} days - 历史天数
 * @param {Array} baseCustomers - 基础客户数据
 * @returns {Array} 历史数据数组
 */
function generateHistoricalData(days = 90, baseCustomers) {
  const historicalData = [];
  const today = new Date();
  
  // 为每一天生成数据
  for (let day = days; day >= 0; day--) {
    const currentDate = new Date(today);
    currentDate.setDate(currentDate.getDate() - day);
    const dateString = currentDate.toISOString().split('T')[0];
    
    // 为每个客户生成该日期的状态
    baseCustomers.forEach(customer => {
      // 根据时间推移调整客户行为，模拟真实的变化
      const timeFactor = 1 - (day / days) * 0.3; // 越往过去，风险越低
      
      // 调整登录次数（过去的时间窗口内的登录次数）
      const adjustedLoginCount = Math.max(0, Math.floor(customer.loginCount * timeFactor * (day / days)));
      
      // 调整最近活跃时间
      let adjustedDaysSinceLastActivity;
      if (customer.daysSinceLastActivity > day) {
        // 如果客户最近活跃时间早于当前历史日期
        adjustedDaysSinceLastActivity = customer.daysSinceLastActivity - day;
      } else {
        // 否则随机生成一个活跃时间
        adjustedDaysSinceLastActivity = getRandomNumber(0, Math.min(day, 30));
      }
      
      // 调整订单金额（累计到该日期的金额）
      const adjustedOrderAmount = customer.totalOrderAmount * (1 - (day / days) * 0.5);
      
      // 调整投诉次数（累计到该日期的次数）
      const adjustedComplaintCount = Math.floor(customer.complaintCount * (1 - (day / days) * 0.7));
      
      // 调整沟通标签（随机变化）
      let adjustedTags;
      if (Math.random() > 0.7) {
        // 30%的概率标签有变化
        const tagChange = getRandomNumber(-1, 2);
        if (tagChange > 0 && customer.communicationTags.length < 5) {
          adjustedTags = [...customer.communicationTags, ...getRandomElements(ALL_TAGS, 1)];
        } else if (tagChange < 0 && customer.communicationTags.length > 0) {
          adjustedTags = customer.communicationTags.slice(0, -1);
        } else {
          adjustedTags = [...customer.communicationTags];
        }
      } else {
        adjustedTags = [...customer.communicationTags];
      }
      
      historicalData.push({
        ...customer,
        date: dateString,
        loginCount: adjustedLoginCount,
        daysSinceLastActivity: adjustedDaysSinceLastActivity,
        totalOrderAmount: adjustedOrderAmount,
        complaintCount: adjustedComplaintCount,
        communicationTags: adjustedTags
      });
    });
  }
  
  return historicalData;
}

// 生成默认数据
const DEFAULT_CUSTOMER_COUNT = 100;
const DEFAULT_TIME_PERIOD = 30;
const DEFAULT_HISTORY_DAYS = 90;

// 生成基础客户数据
const customers = generateCustomers(DEFAULT_CUSTOMER_COUNT, DEFAULT_TIME_PERIOD);

// 生成历史数据
const historicalData = generateHistoricalData(DEFAULT_HISTORY_DAYS, customers);

// ============================================
// 固定测试客户数据（用于验证评分计算）
// ============================================

/**
 * 生成日粒度行为明细数据
 * @param {number} startDaysAgo - 开始日期（多少天前）
 * @param {number} endDaysAgo - 结束日期（多少天前）
 * @param {Function} loginGenerator - 登录次数生成函数
 * @param {Function} orderGenerator - 订单金额生成函数
 * @returns {Array} 日粒度数据数组
 */
function generateDailyData(startDaysAgo, endDaysAgo, loginGenerator, orderGenerator) {
  const dailyData = [];
  const today = new Date();
  
  for (let daysAgo = startDaysAgo; daysAgo >= endDaysAgo; daysAgo--) {
    const date = new Date(today);
    date.setDate(date.getDate() - daysAgo);
    
    dailyData.push({
      date: date.toISOString().split('T')[0],
      daysAgo: daysAgo,
      loginCount: loginGenerator(daysAgo),
      orderAmount: orderGenerator(daysAgo)
    });
  }
  
  return dailyData;
}

/**
 * 测试客户1：最近活跃但投诉多
 * 特征：最近2天活跃，登录频繁，但有4次投诉记录
 * 日粒度数据：过去180天，每天登录2-3次，订单金额约117元/天
 */
const testCustomer1DailyData = generateDailyData(
  179,  // 从179天前开始
  0,    // 到今天结束
  // 登录次数生成器：每天登录2-3次（频繁）
  (daysAgo) => {
    if (daysAgo <= 2) {
      return 2 + Math.floor(Math.random() * 2);  // 最近2天登录2-3次
    }
    return 1 + Math.floor(Math.random() * 3);  // 之前每天登录1-3次
  },
  // 订单金额生成器：每天约117元（3500元/30天）
  (daysAgo) => {
    if (daysAgo % 3 === 0) {  // 每3天下一次单
      return 100 + Math.floor(Math.random() * 50);  // 100-150元
    }
    return 0;  // 其他天没有订单
  }
);

const testCustomer1 = {
  id: 'TEST001',
  name: '测试客户A（活跃但投诉多）',
  loginCount: 60,           // 近30天登录60次（频繁）
  daysSinceLastActivity: 2,  // 最近2天活跃
  totalOrderAmount: 3500,    // 订单金额3500元（高价值）
  orderTrend: 'stable',      // 订单趋势稳定
  complaintCount: 4,         // 4次投诉（多次投诉）
  communicationTags: ['投诉', '服务不满', '功能需求'],
  timePeriod: 30,
  lastActivityDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  joinDate: '2025-06-15',
  averageOrderValue: 350,
  orderCount: 10,
  dailyData: testCustomer1DailyData  // 日粒度行为明细
};

/**
 * 测试客户2：45天没登录但消费高
 * 特征：45天未登录，但订单金额很高，订单趋势增长
 * 日粒度数据：过去180天，45天前每天登录1-2次，最近45天没有登录
 * 订单金额：过去90天每天约283元（8500元/30天），最近45天没有订单
 */
const testCustomer2DailyData = generateDailyData(
  179,  // 从179天前开始
  0,    // 到今天结束
  // 登录次数生成器：45天前每天登录1-2次，最近45天没有登录
  (daysAgo) => {
    if (daysAgo > 45) {
      return 1 + Math.floor(Math.random() * 2);  // 45天前登录1-2次
    }
    return 0;  // 最近45天没有登录
  },
  // 订单金额生成器：45天前每天约283元，最近45天没有订单
  (daysAgo) => {
    if (daysAgo > 45 && daysAgo % 2 === 0) {  // 45天前每2天下一次单
      return 250 + Math.floor(Math.random() * 100);  // 250-350元
    }
    return 0;  // 最近45天没有订单
  }
);

const testCustomer2 = {
  id: 'TEST002',
  name: '测试客户B（久未登录但消费高）',
  loginCount: 0,            // 近30天登录0次（完全没登录）
  daysSinceLastActivity: 45, // 45天未登录
  totalOrderAmount: 8500,    // 订单金额8500元（高价值）
  orderTrend: 'increasing',  // 订单趋势增长
  complaintCount: 0,         // 0次投诉
  communicationTags: ['新功能', '活动参与', '会员咨询'],
  timePeriod: 30,
  lastActivityDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  joinDate: '2025-03-20',
  averageOrderValue: 850,
  orderCount: 10,
  dailyData: testCustomer2DailyData  // 日粒度行为明细
};

/**
 * 测试客户3：登录少、金额下降、还有负面客服标签
 * 特征：登录极少，订单金额低且下降趋势，有多个高风险沟通标签
 * 日粒度数据：过去180天，22天前偶尔登录（每10天登录1次），最近22天没有登录
 * 订单金额：过去90天每天约2.7元（80元/30天），最近30天几乎没有订单
 */
const testCustomer3DailyData = generateDailyData(
  179,  // 从179天前开始
  0,    // 到今天结束
  // 登录次数生成器：22天前每10天登录1次，最近22天没有登录
  (daysAgo) => {
    if (daysAgo > 22 && daysAgo % 10 === 0) {  // 22天前每10天登录1次
      return 1;
    }
    return 0;  // 最近22天没有登录
  },
  // 订单金额生成器：30天前偶尔有小额订单，最近30天几乎没有订单
  (daysAgo) => {
    if (daysAgo > 30 && daysAgo % 15 === 0) {  // 30天前每15天有一次订单
      return 20 + Math.floor(Math.random() * 20);  // 20-40元
    }
    return 0;  // 最近30天几乎没有订单
  }
);

const testCustomer3 = {
  id: 'TEST003',
  name: '测试客户C（多重高风险）',
  loginCount: 3,            // 近30天登录3次（极少）
  daysSinceLastActivity: 22, // 22天未登录
  totalOrderAmount: 80,      // 订单金额80元（低价值）
  orderTrend: 'declining',   // 订单趋势下降
  complaintCount: 2,         // 2次投诉
  communicationTags: ['取消订单', '退款', '价格问题', '体验差'],
  timePeriod: 30,
  lastActivityDate: new Date(Date.now() - 22 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  joinDate: '2025-08-10',
  averageOrderValue: 20,
  orderCount: 4,
  dailyData: testCustomer3DailyData  // 日粒度行为明细
};

// 测试客户数组
const testCustomers = [testCustomer1, testCustomer2, testCustomer3];

// 导出数据和函数
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    customers,
    historicalData,
    testCustomers,
    testCustomer1,
    testCustomer2,
    testCustomer3,
    generateCustomer,
    generateCustomers,
    generateHistoricalData,
    ALL_TAGS,
    CUSTOMER_NAMES
  };
} else {
  // 浏览器环境下直接暴露全局变量
  window.customers = customers;
  window.historicalData = historicalData;
  window.testCustomers = testCustomers;
  window.testCustomer1 = testCustomer1;
  window.testCustomer2 = testCustomer2;
  window.testCustomer3 = testCustomer3;
}