// 客户流失风险分析看板主应用逻辑
// 整合数据、模型和视图，实现完整的交互功能

// 全局变量
let currentCustomers = [];
let currentHistoricalData = [];
let charts = {};
let currentTimePeriod = 30;
let currentRiskLevel = 'all';

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
  initializeApp();
});

/**
 * 初始化应用
 */
function initializeApp() {
  // 初始化数据
  currentCustomers = window.customers || [];
  currentHistoricalData = window.historicalData || [];
  
  // 设置事件监听器
  setupEventListeners();
  
  // 初始渲染
  renderDashboard();
}

/**
 * 设置事件监听器
 */
function setupEventListeners() {
  // 筛选按钮点击事件
  document.getElementById('apply-filter').addEventListener('click', applyFilters);
  
  // 模态框关闭事件
  document.querySelector('.close').addEventListener('click', closeModal);
  
  // 点击模态框外部关闭
  window.addEventListener('click', function(event) {
    const modal = document.getElementById('customer-detail-modal');
    if (event.target === modal) {
      closeModal();
    }
  });
}

/**
 * 应用筛选条件
 */
function applyFilters() {
  const timePeriodSelect = document.getElementById('time-period');
  const riskLevelSelect = document.getElementById('risk-level');
  
  currentTimePeriod = parseInt(timePeriodSelect.value);
  currentRiskLevel = riskLevelSelect.value;
  
  // 根据时间周期重新生成客户数据
  currentCustomers = generateCustomersForTimePeriod(currentTimePeriod);
  
  // 重新渲染看板
  renderDashboard();
}

/**
 * 根据时间周期生成客户数据
 * 重要：时间周期只影响"在该时间窗口内"的指标（如登录次数、订单金额）
 * 不应该调整daysSinceLastActivity，因为这是客户实际的最后活跃时间（距离今天的天数）
 * @param {number} timePeriod - 时间周期（天）
 * @returns {Array} 客户数据数组
 */
function generateCustomersForTimePeriod(timePeriod) {
  // 使用原始数据，但调整与时间窗口相关的字段
  return window.customers.map(customer => {
    // 调整登录次数：时间窗口越短，登录次数越少（与时间周期成正比）
    // 例如：近7天的登录次数 = 近30天登录次数 * (7/30)
    const adjustedLoginCount = Math.max(0, Math.floor(customer.loginCount * (timePeriod / 30)));
    
    // 调整订单金额：与时间周期成正比
    const adjustedOrderAmount = Math.max(0, customer.totalOrderAmount * (timePeriod / 30));
    
    // 重要：不调整daysSinceLastActivity！
    // daysSinceLastActivity是客户实际的最后活跃时间（距离今天的天数）
    // 例如：如果客户35天前最后一次活跃，无论选择7天、30天还是90天时间窗口
    // daysSinceLastActivity都应该是35天，而不是被调整为不超过时间窗口
    
    // 计算在时间窗口内是否有活跃
    // 如果daysSinceLastActivity <= timePeriod，说明在时间窗口内有活跃
    // 否则，在时间窗口内没有活跃
    
    return {
      ...customer,
      loginCount: adjustedLoginCount,
      totalOrderAmount: adjustedOrderAmount,
      timePeriod: timePeriod,
      // 不调整daysSinceLastActivity和lastActivityDate
      // daysSinceLastActivity: customer.daysSinceLastActivity, // 保持原值
      // lastActivityDate: customer.lastActivityDate, // 保持原值
      
      // 添加一个字段表示在时间窗口内是否有活跃
      hasActivityInPeriod: customer.daysSinceLastActivity <= timePeriod
    };
  });
}

/**
 * 渲染整个看板
 */
function renderDashboard() {
  // 计算所有客户的风险信息
  const customersWithRisk = currentCustomers.map(customer => ({
    ...customer,
    riskInfo: calculateRiskScore(customer)
  }));
  
  // 根据风险等级筛选
  let filteredCustomers = customersWithRisk;
  if (currentRiskLevel !== 'all') {
    filteredCustomers = customersWithRisk.filter(customer => 
      customer.riskInfo.level === currentRiskLevel
    );
  }
  
  // 渲染概览卡片
  renderSummaryCards(filteredCustomers);
  
  // 渲染图表
  renderCharts(filteredCustomers);
  
  // 渲染风险原因分析
  renderRiskReasons(filteredCustomers);
  
  // 渲染高风险客户列表
  renderHighRiskCustomers(customersWithRisk);
}

/**
 * 渲染概览卡片
 * @param {Array} customers - 客户数据数组
 */
function renderSummaryCards(customers) {
  // 计算统计数据
  const totalCustomers = customers.length;
  const highRiskCustomers = customers.filter(c => c.riskInfo.level === 'high').length;
  const avgRiskScore = customers.length > 0 
    ? Math.round(customers.reduce((sum, c) => sum + c.riskInfo.score, 0) / customers.length) 
    : 0;
  
  // 计算流失率：超过30天未活跃的客户比例
  // 重要：这里使用原始的daysSinceLastActivity，不随时间窗口变化
  const churnedCustomers = customers.filter(c => 
    c.daysSinceLastActivity > 30
  ).length;
  const churnRate = customers.length > 0 
    ? Math.round((churnedCustomers / customers.length) * 100) 
    : 0;
  
  // 更新DOM
  document.getElementById('total-customers').textContent = totalCustomers;
  document.getElementById('high-risk-customers').textContent = highRiskCustomers;
  document.getElementById('avg-risk-score').textContent = avgRiskScore;
  document.getElementById('churn-rate').textContent = `${churnRate}%`;
}

/**
 * 渲染所有图表
 * @param {Array} customers - 客户数据数组
 */
function renderCharts(customers) {
  // 客户分层图表
  renderCustomerSegmentationChart(customers);
  
  // 风险评分分布图表
  renderRiskScoreDistributionChart(customers);
  
  // 风险趋势图表
  renderRiskTrendChart();
}

/**
 * 渲染客户分层图表
 * @param {Array} customers - 客户数据数组
 */
function renderCustomerSegmentationChart(customers) {
  // 客户分层
  const segments = segmentCustomers(customers.map(c => ({
    ...c,
    riskInfo: undefined
  })));
  
  const segmentData = {
    labels: ['高价值客户', '风险客户', '忠诚客户', '新客户', '流失客户'],
    datasets: [{
      data: [
        segments.highValue.length,
        segments.atRisk.length,
        segments.loyal.length,
        segments.new.length,
        segments.churned.length
      ],
      backgroundColor: [
        '#3498db',  // 高价值客户 - 蓝色
        '#e74c3c',  // 风险客户 - 红色
        '#27ae60',  // 忠诚客户 - 绿色
        '#f39c12',  // 新客户 - 橙色
        '#95a5a6'   // 流失客户 - 灰色
      ],
      borderWidth: 1
    }]
  };
  
  // 如果图表已存在，先销毁
  if (charts.customerSegmentation) {
    charts.customerSegmentation.destroy();
  }
  
  // 创建新图表
  const ctx = document.getElementById('customer-segmentation-chart').getContext('2d');
  charts.customerSegmentation = new Chart(ctx, {
    type: 'pie',
    data: segmentData,
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: 'right',
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              const label = context.label || '';
              const value = context.raw || 0;
              const total = context.dataset.data.reduce((a, b) => a + b, 0);
              const percentage = total > 0 ? Math.round((value / total) * 100) : 0;
              return `${label}: ${value}人 (${percentage}%)`;
            }
          }
        }
      }
    }
  });
}

/**
 * 渲染风险评分分布图表
 * @param {Array} customers - 客户数据数组
 */
function renderRiskScoreDistributionChart(customers) {
  // 按风险评分区间分组
  const scoreRanges = {
    '0-20': 0,
    '21-40': 0,
    '41-60': 0,
    '61-80': 0,
    '81-100': 0
  };
  
  customers.forEach(customer => {
    const score = customer.riskInfo.score;
    if (score <= 20) scoreRanges['0-20']++;
    else if (score <= 40) scoreRanges['21-40']++;
    else if (score <= 60) scoreRanges['41-60']++;
    else if (score <= 80) scoreRanges['61-80']++;
    else scoreRanges['81-100']++;
  });
  
  const distributionData = {
    labels: Object.keys(scoreRanges),
    datasets: [{
      label: '客户数量',
      data: Object.values(scoreRanges),
      backgroundColor: [
        '#27ae60',  // 0-20 - 绿色（低风险）
        '#2ecc71',  // 21-40 - 浅绿色
        '#f39c12',  // 41-60 - 橙色（中风险）
        '#e67e22',  // 61-80 - 深橙色
        '#e74c3c'   // 81-100 - 红色（高风险）
      ],
      borderWidth: 1
    }]
  };
  
  // 如果图表已存在，先销毁
  if (charts.riskScoreDistribution) {
    charts.riskScoreDistribution.destroy();
  }
  
  // 创建新图表
  const ctx = document.getElementById('risk-score-distribution-chart').getContext('2d');
  charts.riskScoreDistribution = new Chart(ctx, {
    type: 'bar',
    data: distributionData,
    options: {
      responsive: true,
      scales: {
        y: {
          beginAtZero: true,
          title: {
            display: true,
            text: '客户数量'
          }
        },
        x: {
          title: {
            display: true,
            text: '风险评分区间'
          }
        }
      },
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              return `客户数量: ${context.raw}`;
            }
          }
        }
      }
    }
  });
}

/**
 * 渲染风险趋势图表
 */
function renderRiskTrendChart() {
  // 计算风险趋势
  const trendData = calculateRiskTrend(currentHistoricalData, currentTimePeriod);
  
  const trendChartData = {
    labels: trendData.labels,
    datasets: [
      {
        label: '高风险客户',
        data: trendData.highRisk,
        borderColor: '#e74c3c',
        backgroundColor: 'rgba(231, 76, 60, 0.1)',
        fill: true,
        tension: 0.4
      },
      {
        label: '中风险客户',
        data: trendData.mediumRisk,
        borderColor: '#f39c12',
        backgroundColor: 'rgba(243, 156, 18, 0.1)',
        fill: true,
        tension: 0.4
      },
      {
        label: '低风险客户',
        data: trendData.lowRisk,
        borderColor: '#27ae60',
        backgroundColor: 'rgba(39, 174, 96, 0.1)',
        fill: true,
        tension: 0.4
      }
    ]
  };
  
  // 如果图表已存在，先销毁
  if (charts.riskTrend) {
    charts.riskTrend.destroy();
  }
  
  // 创建新图表
  const ctx = document.getElementById('risk-trend-chart').getContext('2d');
  charts.riskTrend = new Chart(ctx, {
    type: 'line',
    data: trendChartData,
    options: {
      responsive: true,
      scales: {
        y: {
          beginAtZero: true,
          title: {
            display: true,
            text: '客户数量'
          }
        },
        x: {
          title: {
            display: true,
            text: '日期'
          },
          ticks: {
            maxRotation: 45,
            minRotation: 45
          }
        }
      },
      plugins: {
        legend: {
          position: 'top'
        },
        tooltip: {
          mode: 'index',
          intersect: false
        }
      },
      interaction: {
        mode: 'nearest',
        axis: 'x',
        intersect: false
      }
    }
  });
}

/**
 * 渲染风险原因分析
 * @param {Array} customers - 客户数据数组
 */
function renderRiskReasons(customers) {
  // 分析风险原因
  const riskReasons = analyzeRiskReasons(customers);
  
  // 渲染风险原因图表
  renderRiskReasonsChart(riskReasons);
  
  // 渲染风险原因列表
  renderRiskReasonsList(riskReasons);
}

/**
 * 渲染风险原因图表
 * @param {Array} riskReasons - 风险原因数组
 */
function renderRiskReasonsChart(riskReasons) {
  // 只取前10个原因
  const topReasons = riskReasons.slice(0, 10);
  
  const reasonsData = {
    labels: topReasons.map(item => item.reason.length > 20 ? item.reason.substring(0, 20) + '...' : item.reason),
    datasets: [{
      label: '受影响客户数',
      data: topReasons.map(item => item.count),
      backgroundColor: '#e74c3c',
      borderWidth: 1
    }]
  };
  
  // 如果图表已存在，先销毁
  if (charts.riskReasons) {
    charts.riskReasons.destroy();
  }
  
  // 创建新图表
  const ctx = document.getElementById('risk-reasons-chart').getContext('2d');
  charts.riskReasons = new Chart(ctx, {
    type: 'bar',
    data: reasonsData,
    options: {
      indexAxis: 'y',
      responsive: true,
      scales: {
        x: {
          beginAtZero: true,
          title: {
            display: true,
            text: '客户数量'
          }
        }
      },
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              const index = context.dataIndex;
              const reason = riskReasons[index].reason;
              const count = context.raw;
              return `${reason}: ${count}位客户`;
            }
          }
        }
      }
    }
  });
}

/**
 * 渲染风险原因列表
 * @param {Array} riskReasons - 风险原因数组
 */
function renderRiskReasonsList(riskReasons) {
  const listElement = document.getElementById('risk-reasons-list');
  
  // 清空列表
  listElement.innerHTML = '';
  
  // 如果没有风险原因，显示提示
  if (riskReasons.length === 0) {
    const li = document.createElement('li');
    li.textContent = '暂无主要风险原因';
    listElement.appendChild(li);
    return;
  }
  
  // 只显示前10个原因
  const topReasons = riskReasons.slice(0, 10);
  
  topReasons.forEach((reason, index) => {
    const li = document.createElement('li');
    
    const reasonSpan = document.createElement('span');
    reasonSpan.className = 'reason-name';
    reasonSpan.textContent = `${index + 1}. ${reason.reason}`;
    
    const countSpan = document.createElement('span');
    countSpan.className = 'reason-count';
    countSpan.textContent = `${reason.count}位客户`;
    
    li.appendChild(reasonSpan);
    li.appendChild(countSpan);
    listElement.appendChild(li);
  });
}

/**
 * 渲染高风险客户列表
 * 改进排序逻辑：确保最有可能流失的客户排在前面
 * @param {Array} customers - 客户数据数组
 */
function renderHighRiskCustomers(customers) {
  // 筛选高风险客户
  let highRiskCustomers = customers
    .filter(c => c.riskInfo.level === 'high');
  
  // 改进排序逻辑：
  // 1. 首先按风险评分从高到低排序
  // 2. 评分相同的情况下，按以下优先级排序：
  //    a) 最近活跃时间（越久越靠前）
  //    b) 投诉次数（越多越靠前）
  //    c) 订单金额下降趋势
  //    d) 高风险沟通标签数量
  highRiskCustomers.sort((a, b) => {
    // 1. 按风险评分从高到低排序
    if (b.riskInfo.score !== a.riskInfo.score) {
      return b.riskInfo.score - a.riskInfo.score;
    }
    
    // 2. 评分相同，按最近活跃时间（越久越靠前）
    if (b.daysSinceLastActivity !== a.daysSinceLastActivity) {
      return b.daysSinceLastActivity - a.daysSinceLastActivity;
    }
    
    // 3. 按投诉次数（越多越靠前）
    if (b.complaintCount !== a.complaintCount) {
      return b.complaintCount - a.complaintCount;
    }
    
    // 4. 按订单金额下降趋势
    if (a.orderTrend === 'declining' && b.orderTrend !== 'declining') {
      return -1;
    }
    if (b.orderTrend === 'declining' && a.orderTrend !== 'declining') {
      return 1;
    }
    
    // 5. 按高风险沟通标签数量
    const aHighRiskTags = (a.communicationTags || []).filter(tag => HIGH_RISK_TAGS.includes(tag)).length;
    const bHighRiskTags = (b.communicationTags || []).filter(tag => HIGH_RISK_TAGS.includes(tag)).length;
    if (bHighRiskTags !== aHighRiskTags) {
      return bHighRiskTags - aHighRiskTags;
    }
    
    return 0;
  });
  
  // 只显示前10个
  highRiskCustomers = highRiskCustomers.slice(0, 10);
  
  const tableBody = document.querySelector('#high-risk-customers-table tbody');
  
  // 清空表格
  tableBody.innerHTML = '';
  
  // 如果没有高风险客户，显示提示
  if (highRiskCustomers.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.textContent = '暂无高风险客户';
    tr.appendChild(td);
    tableBody.appendChild(tr);
    return;
  }
  
  // 填充表格
  highRiskCustomers.forEach((customer, index) => {
    const tr = document.createElement('tr');
    
    // 客户ID
    const idTd = document.createElement('td');
    idTd.textContent = customer.id;
    tr.appendChild(idTd);
    
    // 风险评分
    const scoreTd = document.createElement('td');
    scoreTd.textContent = customer.riskInfo.score;
    tr.appendChild(scoreTd);
    
    // 风险等级
    const levelTd = document.createElement('td');
    const levelSpan = document.createElement('span');
    levelSpan.className = `risk-${customer.riskInfo.level}`;
    levelSpan.textContent = getRiskLevelText(customer.riskInfo.level);
    levelTd.appendChild(levelSpan);
    tr.appendChild(levelTd);
    
    // 主要风险原因（取评分分解中权重最高的原因）
    const reasonTd = document.createElement('td');
    const topReason = customer.riskInfo.scoreBreakdown[0];
    reasonTd.textContent = topReason.reason || '无';
    tr.appendChild(reasonTd);
    
    // 最近活跃时间
    const activityTd = document.createElement('td');
    activityTd.textContent = customer.lastActivityDate;
    tr.appendChild(activityTd);
    
    // 操作按钮
    const actionTd = document.createElement('td');
    const viewBtn = document.createElement('button');
    viewBtn.className = 'view-details-btn';
    viewBtn.textContent = '查看详情';
    viewBtn.addEventListener('click', () => showCustomerDetails(customer));
    actionTd.appendChild(viewBtn);
    tr.appendChild(actionTd);
    
    tableBody.appendChild(tr);
  });
}

/**
 * 显示客户详情（改进版：显示详细的评分分解）
 * @param {Object} customer - 客户数据对象
 */
function showCustomerDetails(customer) {
  const modal = document.getElementById('customer-detail-modal');
  const detailsContainer = document.getElementById('customer-details');
  
  // 获取模型说明
  const modelExplanation = getModelExplanation();
  
  // 构建评分分解表格HTML
  let scoreBreakdownHtml = `
    <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
      <thead>
        <tr style="background-color: #f8f9fa;">
          <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">风险因素</th>
          <th style="padding: 10px; text-align: center; border: 1px solid #ddd;">权重</th>
          <th style="padding: 10px; text-align: center; border: 1px solid #ddd;">原始得分</th>
          <th style="padding: 10px; text-align: center; border: 1px solid #ddd;">加权得分</th>
          <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">原因</th>
        </tr>
      </thead>
      <tbody>
  `;
  
  // 添加每个风险因素的评分分解
  customer.riskInfo.scoreBreakdown.forEach(item => {
    // 根据加权得分设置背景色（得分越高越红）
    let rowColor = '';
    if (item.weightedScore >= 20) {
      rowColor = 'background-color: #fdecea;'; // 红色背景（高风险）
    } else if (item.weightedScore >= 10) {
      rowColor = 'background-color: #fff8e6;'; // 橙色背景（中风险）
    } else {
      rowColor = 'background-color: #e8f5e9;'; // 绿色背景（低风险）
    }
    
    scoreBreakdownHtml += `
      <tr style="${rowColor}">
        <td style="padding: 10px; border: 1px solid #ddd; font-weight: 500;">${item.factor}</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd;">${item.weight}%</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd;">${item.rawScore}分</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${item.weightedScore}分</td>
        <td style="padding: 10px; border: 1px solid #ddd; font-size: 13px;">${item.reason}</td>
      </tr>
    `;
  });
  
  scoreBreakdownHtml += `
      </tbody>
    </table>
  `;
  
  // 计算总分说明
  const totalScoreExplanation = `
    <p style="margin-top: 15px; padding: 10px; background-color: #f5f5f5; border-radius: 4px;">
      <strong>总分计算：</strong>${customer.riskInfo.scoreBreakdown.map(item => `${item.weightedScore}`).join(' + ')} = ${customer.riskInfo.totalWeightedScore}分 
      （四舍五入后：<strong>${customer.riskInfo.score}分</strong>）
    </p>
  `;
  
  // 构建详情HTML
  let detailsHtml = `
    <h3>基本信息</h3>
    <p><strong>客户ID：</strong>${customer.id}</p>
    <p><strong>客户姓名：</strong>${customer.name}</p>
    <p><strong>加入日期：</strong>${customer.joinDate}</p>
    
    <h3>风险评估概览</h3>
    <p><strong>风险评分：</strong><span style="font-size: 24px; font-weight: bold; color: ${getRiskLevelColor(customer.riskInfo.level)};">${customer.riskInfo.score}分</span></p>
    <p><strong>风险等级：</strong>
      <span class="risk-${customer.riskInfo.level}" style="font-weight: bold; font-size: 16px;">${getRiskLevelText(customer.riskInfo.level)}</span>
    </p>
    
    <h3>评分详细分解</h3>
    <p style="font-size: 13px; color: #666; margin-bottom: 5px;">
      说明：下表按加权得分从高到低排序，得分越高表示该因素对风险的贡献越大。
      <span style="color: #e74c3c;">红色背景</span>表示高风险因素，
      <span style="color: #f39c12;">橙色背景</span>表示中等风险因素，
      <span style="color: #27ae60;">绿色背景</span>表示低风险因素。
    </p>
    ${scoreBreakdownHtml}
    ${totalScoreExplanation}
    
    <h3>主要风险原因</h3>
    <ul>
  `;
  
  // 添加风险原因（带详细解释）
  customer.riskInfo.reasons.forEach((reason, index) => {
    const explanation = customer.riskInfo.scoreBreakdown[index]?.explanation || '';
    detailsHtml += `<li><strong>${reason}</strong>`;
    if (explanation) {
      detailsHtml += `<br><span style="font-size: 13px; color: #666;">${explanation}</span>`;
    }
    detailsHtml += `</li>`;
  });
  
  detailsHtml += `
    </ul>
    
    <h3>行为数据</h3>
    <p><strong>登录次数（近${customer.timePeriod}天）：</strong>${customer.loginCount}次 
      （平均每周${((customer.loginCount / customer.timePeriod) * 7).toFixed(1)}次）</p>
    <p><strong>最近活跃时间：</strong>${customer.lastActivityDate}（${customer.daysSinceLastActivity}天前）
      ${customer.daysSinceLastActivity > 30 ? '<span style="color: #e74c3c; font-weight: bold;">（超过30天未活跃）</span>' : ''}
    </p>
    <p><strong>总订单金额（近${customer.timePeriod}天）：</strong>¥${customer.totalOrderAmount.toFixed(2)}</p>
    <p><strong>订单数量：</strong>${customer.orderCount}单</p>
    <p><strong>平均订单金额：</strong>¥${customer.averageOrderValue.toFixed(2)}</p>
    <p><strong>订单趋势：</strong>
      <span style="${customer.orderTrend === 'declining' ? 'color: #e74c3c;' : customer.orderTrend === 'increasing' ? 'color: #27ae60;' : ''}">
        ${getOrderTrendText(customer.orderTrend)}
      </span>
    </p>
    <p><strong>投诉次数：</strong>${customer.complaintCount}次
      ${customer.complaintCount > 0 ? '<span style="color: #e74c3c;">（有投诉记录）</span>' : ''}
    </p>
  `;
  
  // 添加沟通标签
  if (customer.communicationTags && customer.communicationTags.length > 0) {
    // 区分高风险和低风险标签
    const highRiskTags = customer.communicationTags.filter(tag => HIGH_RISK_TAGS.includes(tag));
    const mediumRiskTags = customer.communicationTags.filter(tag => MEDIUM_RISK_TAGS.includes(tag));
    const lowRiskTags = customer.communicationTags.filter(tag => 
      !HIGH_RISK_TAGS.includes(tag) && !MEDIUM_RISK_TAGS.includes(tag)
    );
    
    detailsHtml += `
      <h3>客服沟通标签</h3>
      <p>
        ${highRiskTags.length > 0 ? `<strong style="color: #e74c3c;">高风险标签：</strong>${highRiskTags.join('、')}<br>` : ''}
        ${mediumRiskTags.length > 0 ? `<strong style="color: #f39c12;">中等风险标签：</strong>${mediumRiskTags.join('、')}<br>` : ''}
        ${lowRiskTags.length > 0 ? `<strong style="color: #27ae60;">低风险标签：</strong>${lowRiskTags.join('、')}` : ''}
      </p>
    `;
  }
  
  // 添加模型说明
  detailsHtml += `
    <h3>模型说明</h3>
    <p>${modelExplanation.overview}</p>
    
    <h4>风险等级划分标准</h4>
    <ul>
      <li><strong style="color: #e74c3c;">高风险：</strong>${modelExplanation.riskLevels.high.name.split('（')[1]}</li>
      <li style="list-style: none; margin-left: 20px; font-size: 13px; color: #666;">
        ${modelExplanation.riskLevels.high.description}
      </li>
      <li><strong style="color: #f39c12;">中风险：</strong>${modelExplanation.riskLevels.medium.name.split('（')[1]}</li>
      <li style="list-style: none; margin-left: 20px; font-size: 13px; color: #666;">
        ${modelExplanation.riskLevels.medium.description}
      </li>
      <li><strong style="color: #27ae60;">低风险：</strong>${modelExplanation.riskLevels.low.name.split('（')[1]}</li>
      <li style="list-style: none; margin-left: 20px; font-size: 13px; color: #666;">
        ${modelExplanation.riskLevels.low.description}
      </li>
    </ul>
    
    <h4>高风险客户排序逻辑</h4>
    <p style="font-size: 13px; color: #666; line-height: 1.6;">
      ${modelExplanation.rankingLogic}
    </p>
    
    <h4>各评分维度详细说明</h4>
  `;
  
  // 添加各评分维度说明
  modelExplanation.factors.forEach(factor => {
    detailsHtml += `
      <p><strong>${factor.name}</strong></p>
      <p style="font-size: 13px; color: #666; margin-left: 20px;">
        ${factor.description}<br>
        <em>评分规则：${factor.scoring}</em>
      </p>
    `;
  });
  
  // 更新DOM
  detailsContainer.innerHTML = detailsHtml;
  
  // 显示模态框
  modal.style.display = 'block';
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
 * 关闭模态框
 */
function closeModal() {
  const modal = document.getElementById('customer-detail-modal');
  modal.style.display = 'none';
}

// ============================================
// 验证区域逻辑（固定测试客户）
// ============================================

/**
 * 初始化验证区域
 */
function initializeValidationSection() {
  // 设置时间窗口按钮的事件监听器
  const timeButtons = document.querySelectorAll('.validation-time-btn');
  timeButtons.forEach(button => {
    button.addEventListener('click', function() {
      const days = parseInt(this.getAttribute('data-days'));
      renderValidationSection(days);
      
      // 更新按钮样式
      timeButtons.forEach(btn => {
        btn.style.backgroundColor = '#3498db';
      });
      this.style.backgroundColor = '#2980b9';
    });
  });
  
  // 默认渲染近30天
  renderValidationSection(30);
}

/**
 * 获取指定时间窗口的客户数据和评分
 * @param {Object} customer - 原始客户数据
 * @param {number} timePeriod - 时间周期（天）
 * @returns {Object} 包含调整后的数据和评分信息
 */
function getCustomerDataForPeriod(customer, timePeriod) {
  const adjustedCustomer = adjustCustomerForTimePeriod(customer, timePeriod);
  const riskInfo = calculateRiskScore(adjustedCustomer);
  return {
    adjustedCustomer,
    riskInfo,
    timePeriod
  };
}

/**
 * 生成完整的核算表HTML
 * @param {Array} testCustomers - 测试客户数组
 * @param {Array} comparisonPeriods - 对比的时间周期
 * @returns {string} HTML字符串
 */
function generateFullValidationTable(testCustomers, comparisonPeriods) {
  // 收集所有数据
  const allRows = [];
  
  testCustomers.forEach(customer => {
    comparisonPeriods.forEach(period => {
      const data = getCustomerDataForPeriod(customer, period);
      allRows.push({
        customerName: customer.name,
        timePeriod: period,
        loginCount: data.adjustedCustomer.loginCount,
        orderAmount: data.adjustedCustomer.totalOrderAmount,
        orderTrend: data.adjustedCustomer.orderTrend,
        daysSinceLastActivity: data.adjustedCustomer.daysSinceLastActivity,
        complaintCount: data.adjustedCustomer.complaintCount,
        riskScore: data.riskInfo.score,
        riskLevel: data.riskInfo.level,
        dataSource: data.adjustedCustomer.aggregatedFromDailyData ? '日粒度明细汇总' : '比例估算'
      });
    });
  });
  
  // 输出到控制台
  console.log('========================================');
  console.log('📊 固定测试客户核算表（完整数据）');
  console.log('========================================');
  console.table(allRows);
  
  // 生成HTML表格
  let html = `
    <div style="margin-bottom: 30px; padding: 15px; background-color: #fff; border: 2px solid #3498db; border-radius: 8px;">
      <h4 style="margin-top: 0; margin-bottom: 10px; font-size: 16px; color: #3498db;">
        📋 完整核算表（7天 / 30天 / 90天）
      </h4>
      <p style="font-size: 12px; color: #666; margin-bottom: 10px;">
        💡 请同时查看浏览器控制台（F12）获取完整的表格数据
      </p>
      <div style="overflow-x: auto;">
        <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
          <thead>
            <tr style="background-color: #3498db; color: #fff;">
              <th style="padding: 10px; text-align: left; border: 1px solid #2980b9;">客户名</th>
              <th style="padding: 10px; text-align: center; border: 1px solid #2980b9;">时间窗口</th>
              <th style="padding: 10px; text-align: center; border: 1px solid #2980b9;">登录次数</th>
              <th style="padding: 10px; text-align: center; border: 1px solid #2980b9;">订单金额</th>
              <th style="padding: 10px; text-align: center; border: 1px solid #2980b9;">订单趋势</th>
              <th style="padding: 10px; text-align: center; border: 1px solid #2980b9;">最近活跃天数</th>
              <th style="padding: 10px; text-align: center; border: 1px solid #2980b9;">投诉次数</th>
              <th style="padding: 10px; text-align: center; border: 1px solid #2980b9;">风险总分</th>
              <th style="padding: 10px; text-align: center; border: 1px solid #2980b9;">风险等级</th>
              <th style="padding: 10px; text-align: center; border: 1px solid #2980b9;">数据来源</th>
            </tr>
          </thead>
          <tbody>
  `;
  
  allRows.forEach((row, index) => {
    const bgColor = index % 2 === 0 ? '#f8f9fa' : '#ffffff';
    const riskColor = row.riskLevel === 'high' ? '#e74c3c' : (row.riskLevel === 'medium' ? '#f39c12' : '#27ae60');
    const riskBgColor = row.riskLevel === 'high' ? '#fdecea' : (row.riskLevel === 'medium' ? '#fff8e6' : '#e8f5e9');
    
    html += `
      <tr style="background-color: ${bgColor};">
        <td style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: 500;">${row.customerName}</td>
        <td style="padding: 8px; text-align: center; border: 1px solid #ddd;">近${row.timePeriod}天</td>
        <td style="padding: 8px; text-align: center; border: 1px solid #ddd;">${row.loginCount}次</td>
        <td style="padding: 8px; text-align: center; border: 1px solid #ddd;">¥${row.orderAmount.toFixed(2)}</td>
        <td style="padding: 8px; text-align: center; border: 1px solid #ddd;">${getOrderTrendText(row.orderTrend)}</td>
        <td style="padding: 8px; text-align: center; border: 1px solid #ddd;">${row.daysSinceLastActivity}天</td>
        <td style="padding: 8px; text-align: center; border: 1px solid #ddd;">${row.complaintCount}次</td>
        <td style="padding: 8px; text-align: center; border: 1px solid #ddd; background-color: ${riskBgColor}; font-weight: bold; color: ${riskColor};">
          ${row.riskScore}分
        </td>
        <td style="padding: 8px; text-align: center; border: 1px solid #ddd; background-color: ${riskBgColor}; font-weight: bold; color: ${riskColor};">
          ${getRiskLevelText(row.riskLevel)}
        </td>
        <td style="padding: 8px; text-align: center; border: 1px solid #ddd; font-size: 11px;">
          ${row.dataSource === '日粒度明细汇总' ? '✅ 日粒度明细汇总' : '⚠️ 比例估算'}
        </td>
      </tr>
    `;
  });
  
  html += `
          </tbody>
        </table>
      </div>
    </div>
  `;
  
  return html;
}

/**
 * 渲染验证区域
 * 同时展示7天、30天、90天三个窗口的对比数据
 * @param {number} currentPeriod - 当前选中的时间周期（天）
 */
function renderValidationSection(currentPeriod) {
  // 更新当前时间窗口显示
  document.getElementById('validation-current-time').innerHTML = 
    `当前验证时间窗口：<strong>近${currentPeriod}天</strong>`;
  
  // 获取测试客户数据
  const testCustomers = window.testCustomers || [];
  if (testCustomers.length === 0) {
    document.getElementById('validation-customers-container').innerHTML = 
      '<p style="color: #e74c3c;">未找到测试客户数据</p>';
    return;
  }
  
  // 需要对比的时间窗口
  const comparisonPeriods = [7, 30, 90];
  
  // 生成完整的核算表
  let html = generateFullValidationTable(testCustomers, comparisonPeriods);
  
  // 渲染每个测试客户
  testCustomers.forEach((customer, index) => {
    // 获取所有时间窗口的数据
    const periodData = comparisonPeriods.map(period => 
      getCustomerDataForPeriod(customer, period)
    );
    
    // 生成对比HTML
    html += generateCustomerComparisonHTML(customer, periodData, index);
  });
  
  document.getElementById('validation-customers-container').innerHTML = html;
}

/**
 * 生成客户多时间窗口对比HTML
 * @param {Object} originalCustomer - 原始客户数据
 * @param {Array} periodData - 各时间窗口的数据数组
 * @param {number} index - 客户索引
 * @returns {string} HTML字符串
 */
function generateCustomerComparisonHTML(originalCustomer, periodData, index) {
  const customerColors = ['#e8f4f8', '#f8e8f4', '#f4f8e8'];
  const borderColors = ['#3498db', '#9b59b6', '#27ae60'];
  
  const bgColor = customerColors[index % 3];
  const borderColor = borderColors[index % 3];
  
  // 生成对比表格
  const comparisonTable = generateComparisonTable(periodData);
  
  // 生成详细评分分解（显示当前30天窗口的详细分解）
  const currentPeriod30 = periodData.find(p => p.timePeriod === 30);
  const breakdownTable = currentPeriod30 ? generateBreakdownTable(currentPeriod30.riskInfo) : '';
  const totalCalculation = currentPeriod30 ? generateTotalCalculation(currentPeriod30.riskInfo) : '';
  
  return `
    <div style="margin-bottom: 35px; padding: 20px; background-color: ${bgColor}; border: 2px solid ${borderColor}; border-radius: 8px;">
      <!-- 客户基本信息 -->
      <h3 style="margin-top: 0; margin-bottom: 15px; color: ${borderColor};">
        测试客户 ${index + 1}：${originalCustomer.name}
      </h3>
      
      <!-- 客户特征说明 -->
      <div style="margin-bottom: 15px; padding: 10px; background-color: #fff; border-radius: 4px; font-size: 13px;">
        <strong>客户特征：</strong>${getCustomerFeatureDescription(originalCustomer)}
      </div>
      
      <!-- 多时间窗口对比表格 -->
      <div style="margin-bottom: 20px; padding: 15px; background-color: #fff; border-radius: 6px;">
        <h4 style="margin-top: 0; margin-bottom: 10px; font-size: 15px;">📊 多时间窗口对比（7天 / 30天 / 90天）</h4>
        ${comparisonTable}
      </div>
      
      <!-- 详细评分分解（以30天窗口为例） -->
      <div style="margin-bottom: 15px; padding: 15px; background-color: #fff; border-radius: 6px;">
        <h4 style="margin-top: 0; margin-bottom: 10px; font-size: 15px;">🔍 详细评分分解（以近30天窗口为例）</h4>
        ${breakdownTable}
      </div>
      
      <!-- 总分计算过程 -->
      <div style="padding: 15px; background-color: #fff; border-radius: 6px;">
        <h4 style="margin-top: 0; margin-bottom: 10px; font-size: 15px;">🧮 总分计算过程（近30天窗口）</h4>
        ${totalCalculation}
      </div>
    </div>
  `;
}

/**
 * 生成多时间窗口对比表格
 * @param {Array} periodData - 各时间窗口的数据数组
 * @returns {string} HTML字符串
 */
function generateComparisonTable(periodData) {
  // 按时间周期排序
  const sortedData = [...periodData].sort((a, b) => a.timePeriod - b.timePeriod);
  
  let html = `
    <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
      <thead>
        <tr style="background-color: #f8f9fa;">
          <th style="padding: 10px; text-align: left; border: 1px solid #ddd; font-weight: bold;">指标</th>
  `;
  
  // 添加时间周期列
  sortedData.forEach(data => {
    html += `
      <th style="padding: 10px; text-align: center; border: 1px solid #ddd; font-weight: bold;">近${data.timePeriod}天</th>
    `;
  });
  
  html += `
      </tr>
    </thead>
    <tbody>
  `;
  
  // 登录次数
  html += `
    <tr>
      <td style="padding: 8px; border: 1px solid #ddd; font-weight: 500;">登录次数</td>
  `;
  sortedData.forEach(data => {
    const loginCount = data.adjustedCustomer.loginCount;
    const color = loginCount < 10 ? '#e74c3c' : (loginCount < 30 ? '#f39c12' : '#27ae60');
    html += `
      <td style="padding: 8px; text-align: center; border: 1px solid #ddd; color: ${color}; font-weight: bold;">
        ${loginCount}次
      </td>
    `;
  });
  html += `</tr>`;
  
  // 订单金额
  html += `
    <tr>
      <td style="padding: 8px; border: 1px solid #ddd; font-weight: 500;">订单金额</td>
  `;
  sortedData.forEach(data => {
    const orderAmount = data.adjustedCustomer.totalOrderAmount;
    const color = orderAmount < 500 ? '#e74c3c' : (orderAmount < 2000 ? '#f39c12' : '#27ae60');
    html += `
      <td style="padding: 8px; text-align: center; border: 1px solid #ddd; color: ${color}; font-weight: bold;">
        ¥${orderAmount.toFixed(2)}
      </td>
    `;
  });
  html += `</tr>`;
  
  // 订单趋势
  html += `
    <tr>
      <td style="padding: 8px; border: 1px solid #ddd; font-weight: 500;">订单趋势</td>
  `;
  sortedData.forEach(data => {
    const trend = data.adjustedCustomer.orderTrend;
    const trendText = getOrderTrendText(trend);
    const color = trend === 'declining' ? '#e74c3c' : (trend === 'increasing' ? '#27ae60' : '#3498db');
    html += `
      <td style="padding: 8px; text-align: center; border: 1px solid #ddd; color: ${color}; font-weight: bold;">
        ${trendText}
      </td>
    `;
  });
  html += `</tr>`;
  
  // 最近活跃时间（非窗口相关，所有窗口相同）
  const daysSinceLastActivity = sortedData[0].adjustedCustomer.daysSinceLastActivity;
  const activityColor = daysSinceLastActivity > 30 ? '#e74c3c' : (daysSinceLastActivity > 14 ? '#f39c12' : '#27ae60');
  html += `
    <tr>
      <td style="padding: 8px; border: 1px solid #ddd; font-weight: 500;">最近活跃时间</td>
  `;
  sortedData.forEach(() => {
    html += `
      <td style="padding: 8px; text-align: center; border: 1px solid #ddd; color: ${activityColor}; font-weight: bold;">
        ${daysSinceLastActivity}天前
      </td>
    `;
  });
  html += `</tr>`;
  
  // 投诉次数（非窗口相关）
  const complaintCount = sortedData[0].adjustedCustomer.complaintCount;
  const complaintColor = complaintCount > 0 ? '#e74c3c' : '#27ae60';
  html += `
    <tr>
      <td style="padding: 8px; border: 1px solid #ddd; font-weight: 500;">投诉次数</td>
  `;
  sortedData.forEach(() => {
    html += `
      <td style="padding: 8px; text-align: center; border: 1px solid #ddd; color: ${complaintColor}; font-weight: bold;">
        ${complaintCount}次
      </td>
    `;
  });
  html += `</tr>`;
  
  // 风险评分
  html += `
    <tr style="background-color: #f0f8ff;">
      <td style="padding: 10px; border: 1px solid #ddd; font-weight: bold;">风险评分</td>
  `;
  sortedData.forEach(data => {
    const score = data.riskInfo.score;
    const level = data.riskInfo.level;
    const color = getRiskLevelColor(level);
    const bgColor = level === 'high' ? '#fdecea' : (level === 'medium' ? '#fff8e6' : '#e8f5e9');
    html += `
      <td style="padding: 10px; text-align: center; border: 1px solid #ddd; background-color: ${bgColor};">
        <span style="font-size: 18px; font-weight: bold; color: ${color};">${score}分</span>
        <br>
        <span style="font-size: 12px; color: ${color};">(${getRiskLevelText(level)})</span>
      </td>
    `;
  });
  html += `</tr>`;
  
  // 数据来源说明
  html += `
    <tr style="background-color: #f9f9f9;">
      <td style="padding: 8px; border: 1px solid #ddd; font-weight: 500;">数据来源</td>
  `;
  sortedData.forEach(data => {
    const isAggregated = data.adjustedCustomer.aggregatedFromDailyData;
    html += `
      <td style="padding: 8px; text-align: center; border: 1px solid #ddd; font-size: 12px; color: #666;">
        ${isAggregated ? '✅ 日粒度明细汇总' : '⚠️ 比例估算'}
      </td>
    `;
  });
  html += `</tr>`;
  
  html += `
      </tbody>
    </table>
  `;
  
  // 添加变化说明
  html += `
    <div style="margin-top: 10px; padding: 10px; background-color: #f8f9fa; border-radius: 4px; font-size: 12px; color: #666;">
      <p style="margin: 0 0 5px 0;"><strong>说明：</strong></p>
      <p style="margin: 0;">
        • <span style="color: #27ae60;">绿色</span> = 低风险/良好 | 
        <span style="color: #f39c12;">橙色</span> = 中等风险 | 
        <span style="color: #e74c3c;">红色</span> = 高风险/异常
      </p>
      <p style="margin: 5px 0 0 0;">
        • 窗口相关指标（登录次数、订单金额）随时间窗口变化；非窗口相关指标（最近活跃时间、投诉次数）保持不变
      </p>
    </div>
  `;
  
  return html;
}

/**
 * 获取客户特征描述
 * @param {Object} customer - 客户数据
 * @returns {string} 特征描述
 */
function getCustomerFeatureDescription(customer) {
  const descriptions = [];
  
  if (customer.daysSinceLastActivity <= 7) {
    descriptions.push('最近活跃（7天内）');
  } else if (customer.daysSinceLastActivity <= 30) {
    descriptions.push('近期活跃（30天内）');
  } else {
    descriptions.push('久未活跃（超过30天）');
  }
  
  if (customer.loginCount >= 30) {
    descriptions.push('登录频繁');
  } else if (customer.loginCount >= 10) {
    descriptions.push('登录一般');
  } else {
    descriptions.push('登录极少');
  }
  
  if (customer.totalOrderAmount >= 2000) {
    descriptions.push('高价值客户');
  } else if (customer.totalOrderAmount >= 500) {
    descriptions.push('中价值客户');
  } else {
    descriptions.push('低价值客户');
  }
  
  if (customer.complaintCount >= 3) {
    descriptions.push('多次投诉');
  } else if (customer.complaintCount >= 1) {
    descriptions.push('有投诉记录');
  }
  
  if (customer.communicationTags && customer.communicationTags.length > 0) {
    const highRiskTags = customer.communicationTags.filter(tag => 
      ['取消订单', '退款', '投诉', '服务不满', '价格问题', '竞争对手', '不再使用', '体验差'].includes(tag)
    );
    if (highRiskTags.length >= 2) {
      descriptions.push('多个高风险沟通标签');
    } else if (highRiskTags.length >= 1) {
      descriptions.push('有高风险沟通标签');
    }
  }
  
  return descriptions.join('、');
}

/**
 * 从日粒度明细中按时间窗口汇总指标
 * @param {Object} customer - 客户数据（包含dailyData）
 * @param {number} timePeriod - 时间周期（天）
 * @returns {Object} 包含汇总指标的对象
 */
function aggregateFromDailyData(customer, timePeriod) {
  if (!customer.dailyData || !Array.isArray(customer.dailyData)) {
    return null;
  }
  
  // 筛选出时间窗口内的数据（最近timePeriod天）
  const windowData = customer.dailyData.filter(item => 
    item.daysAgo >= 0 && item.daysAgo < timePeriod
  );
  
  // 汇总登录次数
  const totalLoginCount = windowData.reduce((sum, item) => sum + item.loginCount, 0);
  
  // 汇总订单金额
  const totalOrderAmount = windowData.reduce((sum, item) => sum + item.orderAmount, 0);
  
  // 计算订单趋势（对比前后两个时间段）
  const midPoint = Math.floor(timePeriod / 2);
  const firstHalfData = windowData.filter(item => item.daysAgo >= midPoint);
  const secondHalfData = windowData.filter(item => item.daysAgo < midPoint);
  
  const firstHalfAmount = firstHalfData.reduce((sum, item) => sum + item.orderAmount, 0);
  const secondHalfAmount = secondHalfData.reduce((sum, item) => sum + item.orderAmount, 0);
  
  let orderTrend = 'stable';
  if (secondHalfAmount > firstHalfAmount * 1.2) {
    orderTrend = 'increasing';
  } else if (secondHalfAmount < firstHalfAmount * 0.8) {
    orderTrend = 'declining';
  }
  
  return {
    loginCount: totalLoginCount,
    totalOrderAmount: totalOrderAmount,
    orderTrend: orderTrend,
    windowData: windowData  // 保留窗口内的原始数据用于展示
  };
}

/**
 * 根据时间周期调整客户数据（窗口相关指标）
 * 优先使用日粒度明细汇总，如果没有明细则使用比例缩放作为备用
 * @param {Object} customer - 原始客户数据
 * @param {number} timePeriod - 时间周期（天）
 * @returns {Object} 调整后的客户数据
 */
function adjustCustomerForTimePeriod(customer, timePeriod) {
  // 创建副本，不修改原始数据
  const adjusted = { ...customer };
  
  // 优先尝试从日粒度明细汇总
  const aggregated = aggregateFromDailyData(customer, timePeriod);
  
  if (aggregated) {
    // 使用明细汇总的真实数据
    adjusted.loginCount = aggregated.loginCount;
    adjusted.totalOrderAmount = aggregated.totalOrderAmount;
    adjusted.orderTrend = aggregated.orderTrend;
    adjusted.aggregatedFromDailyData = true;  // 标记为从明细汇总
  } else {
    // 备用方案：按比例缩放（用于没有日粒度明细的客户）
    adjusted.loginCount = Math.max(0, Math.floor(customer.loginCount * (timePeriod / 30)));
    adjusted.totalOrderAmount = Math.max(0, customer.totalOrderAmount * (timePeriod / 30));
    adjusted.aggregatedFromDailyData = false;  // 标记为按比例估算
  }
  
  // 更新时间周期
  adjusted.timePeriod = timePeriod;
  
  // 不调整以下指标（非窗口相关）：
  // - daysSinceLastActivity：客户实际的最后活跃时间（距离今天的天数）
  // - complaintCount：投诉次数（历史累计）
  // - communicationTags：客服标签（历史记录）
  
  return adjusted;
}

/**
 * 生成单个测试客户的验证HTML
 * @param {Object} customer - 客户数据
 * @param {Object} riskInfo - 风险评分信息
 * @param {number} timePeriod - 时间周期
 * @param {number} index - 客户索引
 * @returns {string} HTML字符串
 */
function generateCustomerValidationHTML(customer, riskInfo, timePeriod, index) {
  const customerColors = ['#e8f4f8', '#f8e8f4', '#f4f8e8'];
  const borderColors = ['#3498db', '#9b59b6', '#27ae60'];
  
  const bgColor = customerColors[index % 3];
  const borderColor = borderColors[index % 3];
  
  // 计算各指标在不同时间窗口的变化说明
  const changeExplanation = generateChangeExplanation(customer, timePeriod);
  
  // 生成分数分解表格
  const breakdownTable = generateBreakdownTable(riskInfo);
  
  // 生成总分计算说明
  const totalCalculation = generateTotalCalculation(riskInfo);
  
  return `
    <div style="margin-bottom: 25px; padding: 20px; background-color: ${bgColor}; border: 2px solid ${borderColor}; border-radius: 8px;">
      <!-- 客户基本信息 -->
      <h3 style="margin-top: 0; margin-bottom: 15px; color: ${borderColor};">
        测试客户 ${index + 1}：${customer.name}
      </h3>
      
      <!-- 原始字段展示 -->
      <div style="margin-bottom: 15px; padding: 15px; background-color: #fff; border-radius: 6px;">
        <h4 style="margin-top: 0; margin-bottom: 10px; font-size: 15px;">📋 原始字段（近${timePeriod}天窗口）</h4>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; font-size: 13px;">
          <div><strong>客户ID：</strong>${customer.id}</div>
          <div><strong>登录次数：</strong>${customer.loginCount}次 
            <span style="color: #e67e22;">（窗口相关：${changeExplanation.loginChange}）</span>
          </div>
          <div><strong>最近活跃：</strong>${customer.daysSinceLastActivity}天前 
            <span style="color: #27ae60;">（非窗口相关：不变）</span>
          </div>
          <div><strong>订单金额：</strong>¥${customer.totalOrderAmount.toFixed(2)} 
            <span style="color: #e67e22;">（窗口相关：${changeExplanation.orderChange}）</span>
          </div>
          <div><strong>订单趋势：</strong>${getOrderTrendText(customer.orderTrend)}</div>
          <div><strong>投诉次数：</strong>${customer.complaintCount}次 
            <span style="color: #27ae60;">（非窗口相关：不变）</span>
          </div>
          <div><strong>客服标签：</strong>${customer.communicationTags.join('、')} 
            <span style="color: #27ae60;">（非窗口相关：不变）</span>
          </div>
        </div>
      </div>
      
      <!-- 评分分解 -->
      <div style="margin-bottom: 15px; padding: 15px; background-color: #fff; border-radius: 6px;">
        <h4 style="margin-top: 0; margin-bottom: 10px; font-size: 15px;">📊 评分分解（按加权得分降序）</h4>
        ${breakdownTable}
      </div>
      
      <!-- 总分计算 -->
      <div style="margin-bottom: 15px; padding: 15px; background-color: #fff; border-radius: 6px;">
        <h4 style="margin-top: 0; margin-bottom: 10px; font-size: 15px;">🧮 总分计算过程</h4>
        ${totalCalculation}
      </div>
      
      <!-- 风险等级和原因 -->
      <div style="padding: 15px; background-color: #fff; border-radius: 6px;">
        <h4 style="margin-top: 0; margin-bottom: 10px; font-size: 15px;">⚠️ 风险评估结果</h4>
        <div style="display: flex; align-items: center; gap: 20px; margin-bottom: 10px;">
          <div style="font-size: 24px; font-weight: bold; color: ${getRiskLevelColor(riskInfo.level)};">
            风险评分：${riskInfo.score}分
          </div>
          <div style="font-size: 18px; font-weight: bold; color: ${getRiskLevelColor(riskInfo.level)};">
            风险等级：${getRiskLevelText(riskInfo.level)}
          </div>
        </div>
        <div>
          <strong>主要风险原因：</strong>
          <ul style="margin-top: 5px; margin-bottom: 0; padding-left: 20px;">
            ${riskInfo.reasons.map(reason => `<li>${reason}</li>`).join('')}
          </ul>
        </div>
      </div>
    </div>
  `;
}

/**
 * 生成指标变化说明
 * @param {Object} customer - 客户数据
 * @param {number} timePeriod - 时间周期
 * @returns {Object} 变化说明
 */
function generateChangeExplanation(customer, timePeriod) {
  // 原始数据是基于30天的
  const originalLoginCount = window.testCustomers ? 
    window.testCustomers.find(c => c.id === customer.id)?.loginCount || customer.loginCount : 
    customer.loginCount;
  const originalOrderAmount = window.testCustomers ? 
    window.testCustomers.find(c => c.id === customer.id)?.totalOrderAmount || customer.totalOrderAmount : 
    customer.totalOrderAmount;
  
  const loginRatio = timePeriod / 30;
  const orderRatio = timePeriod / 30;
  
  let loginChange = '';
  let orderChange = '';
  
  if (timePeriod === 30) {
    loginChange = '当前为基准值';
    orderChange = '当前为基准值';
  } else if (timePeriod < 30) {
    loginChange = `按比例减少：${originalLoginCount} × ${loginRatio.toFixed(2)} = ${customer.loginCount}`;
    orderChange = `按比例减少：¥${originalOrderAmount.toFixed(2)} × ${orderRatio.toFixed(2)} = ¥${customer.totalOrderAmount.toFixed(2)}`;
  } else {
    loginChange = `按比例增加：${originalLoginCount} × ${loginRatio.toFixed(2)} = ${customer.loginCount}`;
    orderChange = `按比例增加：¥${originalOrderAmount.toFixed(2)} × ${orderRatio.toFixed(2)} = ¥${customer.totalOrderAmount.toFixed(2)}`;
  }
  
  return { loginChange, orderChange };
}

/**
 * 生成分数分解表格
 * @param {Object} riskInfo - 风险评分信息
 * @returns {string} HTML字符串
 */
function generateBreakdownTable(riskInfo) {
  let html = `
    <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
      <thead>
        <tr style="background-color: #f8f9fa;">
          <th style="padding: 8px; text-align: left; border: 1px solid #ddd;">风险因素</th>
          <th style="padding: 8px; text-align: center; border: 1px solid #ddd;">权重</th>
          <th style="padding: 8px; text-align: center; border: 1px solid #ddd;">原始得分</th>
          <th style="padding: 8px; text-align: center; border: 1px solid #ddd;">加权得分</th>
          <th style="padding: 8px; text-align: left; border: 1px solid #ddd;">计算说明</th>
        </tr>
      </thead>
      <tbody>
  `;
  
  riskInfo.scoreBreakdown.forEach(item => {
    // 根据加权得分设置背景色
    let rowColor = '';
    if (item.weightedScore >= 20) {
      rowColor = 'background-color: #fdecea;'; // 红色背景
    } else if (item.weightedScore >= 10) {
      rowColor = 'background-color: #fff8e6;'; // 橙色背景
    } else {
      rowColor = 'background-color: #e8f5e9;'; // 绿色背景
    }
    
    // 生成计算说明
    const calculation = `${item.rawScore} × ${item.weight}% = ${item.weightedScore}`;
    
    html += `
      <tr style="${rowColor}">
        <td style="padding: 8px; border: 1px solid #ddd; font-weight: 500;">${item.factor}</td>
        <td style="padding: 8px; text-align: center; border: 1px solid #ddd;">${item.weight}%</td>
        <td style="padding: 8px; text-align: center; border: 1px solid #ddd;">${item.rawScore}分</td>
        <td style="padding: 8px; text-align: center; border: 1px solid #ddd; font-weight: bold;">${item.weightedScore}分</td>
        <td style="padding: 8px; border: 1px solid #ddd; font-size: 12px; color: #666;">
          ${calculation}<br>
          <em>${item.reason}</em>
        </td>
      </tr>
    `;
  });
  
  html += `
      </tbody>
    </table>
  `;
  
  return html;
}

/**
 * 生成总分计算说明
 * @param {Object} riskInfo - 风险评分信息
 * @returns {string} HTML字符串
 */
function generateTotalCalculation(riskInfo) {
  const weightedScores = riskInfo.scoreBreakdown.map(item => item.weightedScore);
  const sum = weightedScores.reduce((a, b) => a + b, 0);
  const roundedSum = Math.round(sum);
  
  return `
    <div style="font-family: monospace; font-size: 14px; padding: 15px; background-color: #f8f9fa; border-radius: 6px;">
      <p style="margin: 0 0 10px 0;"><strong>计算过程：</strong></p>
      <p style="margin: 0 0 5px 0;">
        ${weightedScores.map((score, index) => {
          const factor = riskInfo.scoreBreakdown[index].factor;
          return `${score} (${factor})`;
        }).join(' + ')}
      </p>
      <p style="margin: 0 0 5px 0;">
        = <strong>${sum.toFixed(1)}</strong> 分（精确值）
      </p>
      <p style="margin: 0;">
        ≈ <strong style="font-size: 18px; color: ${getRiskLevelColor(riskInfo.level)};">${roundedSum}</strong> 分（四舍五入后）
      </p>
    </div>
    
    <div style="margin-top: 10px; padding: 10px; background-color: #e8f4f8; border-radius: 4px; font-size: 13px;">
      <p style="margin: 0;"><strong>验证说明：</strong></p>
      <p style="margin: 5px 0 0 0;">
        1. 每个风险因素的加权得分 = 原始得分 × 权重百分比<br>
        2. 总分 = 所有加权得分之和<br>
        3. 最终评分 = 总分四舍五入到整数<br>
        4. 风险等级：≥70分=高风险，40-69分=中风险，≤39分=低风险
      </p>
    </div>
  `;
}

// 在页面加载完成后初始化验证区域
document.addEventListener('DOMContentLoaded', function() {
  // 延迟一点执行，确保数据已加载
  setTimeout(function() {
    if (typeof initializeValidationSection === 'function') {
      initializeValidationSection();
    }
  }, 100);
});