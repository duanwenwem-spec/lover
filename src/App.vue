<template>
  <div class="quiz-container">
    <header class="quiz-header">
      <h1 class="main-title">🎯小婷的秘密武器</h1>
      <div class="controls-grid">
        <div class="control-item">
          <span class="label">切换科目:</span>
          <select
            v-model="currentBank"
            @change="handleBankChange"
            class="styled-select"
          >
            <option value="culture">🏛️ 《中华文化》</option>
            <option value="history">🇨🇳 《近代史纲要》</option>
            <option value="english">📝 《词汇练习》</option>
          </select>
        </div>
        <div class="control-item">
          <span class="label">复习模式:</span>
          <div class="button-group">
            <button
              :class="['mode-btn', { active: quizMode === 'practice' }]"
              @click="switchMode('practice')"
            >
              ✍️ 模拟答题
            </button>
            <button
              :class="['mode-btn', { active: quizMode === 'read' }]"
              @click="switchMode('read')"
            >
              📖 快速背题
            </button>
          </div>
        </div>
        <div class="control-item">
          <button
            :class="['toggle-btn', { 'is-random': isShuffle }]"
            @click="toggleShuffle"
          >
            {{ isShuffle ? "🔢 恢复标准顺序" : "🔀 开启随机乱序" }}
          </button>
        </div>
      </div>
    </header>

    <div v-if="loading" class="status-box">
      <div class="spinner"></div>
      <p>题库正在全力加载中...</p>
    </div>

    <main v-else-if="questions.length > 0" class="quiz-content">
      <section class="meta-section">
        <div class="meta-text">
          <span
            >当前进度:
            <strong class="highlight">{{ currentIndex + 1 }}</strong> /
            {{ questions.length }}</span
          >
          <button class="reset-btn" @click="resetCurrentProgress">
            🔄 重置当前进度 (清零)
          </button>
          <span
            >本次模拟得分率:
            <strong class="highlight">{{ scorePercent }}%</strong></span
          >
        </div>
        <div class="progress-track">
          <div
            class="progress-bar"
            :style="{
              width: ((currentIndex + 1) / questions.length) * 100 + '%',
            }"
          ></div>
        </div>
      </section>

      <article class="question-card">
        <div class="card-badge-row">
          <span class="badge type-badge">{{
            translateType(currentQuestion.type)
          }}</span>
          <span
            v-if="wrongPool.includes(currentQuestion.id)"
            class="badge wrong-badge"
            >⚠️ 曾做错题</span
          >
        </div>

        <h2 class="question-text">
          {{ currentIndex + 1 }}. {{ currentQuestion.question }}
        </h2>

        <div class="options-container">
          <button
            v-for="(text, key) in currentQuestion.options"
            :key="key"
            :class="['option-btn', getOptionClass(key)]"
            :disabled="
              quizMode === 'read' ||
              (quizMode === 'practice' &&
                isSubmitted &&
                currentQuestion.type !== 'multi')
            "
            @click="handleSelectOption(key)"
          >
            <span class="option-index">{{ key }}</span>
            <span class="option-value">{{ text }}</span>
          </button>
        </div>

        <div class="action-bar">
          <button
            class="nav-btn"
            :disabled="currentIndex === 0"
            @click="goPrev"
          >
            上一题
          </button>

          <button
            class="nav-btn next-btn"
            :disabled="currentIndex === questions.length - 1"
            @click="goNext"
          >
            下一题
          </button>
        </div>
      </article>

      <transition name="slide-fade">
        <section
          v-if="quizMode === 'read' || isSubmitted"
          class="explanation-section"
        >
          <div class="status-headline">
            <h3
              v-if="quizMode === 'practice'"
              :class="isUserCorrect ? 'success-text' : 'danger-text'"
            >
              {{
                isUserCorrect
                  ? "🎉 回答正确！小婷真棒"
                  : "❌ 小婷在努力记一下喔"
              }}
            </h3>
            <h3 v-else class="info-text">💡 核心要点对照</h3>
          </div>
          <p class="correct-answer-line">
            参考标准答案:
            <span class="ans-pill">{{
              formatAnswerDisplay(currentQuestion.answer)
            }}</span>
          </p>
          <div class="explanation-details">
            <p class="exp-title">📝 知识点延伸解析：</p>
            <p class="exp-text">
              {{ currentQuestion.explanation || "这是基础题喔，小婷多背一下" }}
            </p>
          </div>
        </section>
      </transition>
    </main>

    <div v-else class="status-box error-box">
      <p>
        ⚠️ 未能检测到题库内容，请检查 public/data/ 下对应的 JSON
        文件。或是网络请求出现异常。
      </p>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted, onUnmounted } from "vue";

export default {
  name: "App",
  setup() {
    // 基础核心状态变量
    const currentBank = ref("culture");
    const quizMode = ref("practice");
    const rawQuestions = ref([]);
    const questions = ref([]);
    const currentIndex = ref(0);
    const loading = ref(true);
    const isShuffle = ref(false);

    // 用户即时交互状态
    const selectedOptions = ref([]);
    const isSubmitted = ref(false); // 在新逻辑中：表示当前题目的对错/解析是否已展示
    const correctCount = ref(0);
    const attemptedCount = ref(0);
    const wrongPool = ref([]);

    // 计算当前活动题目对象
    const currentQuestion = computed(() => {
      return questions.value[currentIndex.value] || {};
    });

    // 计算模拟正确率
    const scorePercent = computed(() => {
      if (attemptedCount.value === 0) return 0;
      return Math.round((correctCount.value / attemptedCount.value) * 100);
    });

    // 校验用户当前选中项与正确答案是否吻合
    const isUserCorrect = computed(() => {
      if (!currentQuestion.value) return false;
      const rightAnswer = currentQuestion.value.answer;
      if (Array.isArray(rightAnswer)) {
        return (
          selectedOptions.value.length === rightAnswer.length &&
          selectedOptions.value.every((v) => rightAnswer.includes(v))
        );
      }
      return selectedOptions.value[0] === rightAnswer;
    });

    // 单选题、判断题、多选题映射
    const translateType = (type) => {
      if (type === "single") return "单选题";
      if (type === "multi") return "多选题";
      if (type === "judge") return "判断题";
      return "客观题";
    };

    // 格式化输出判断题等特定标识
    const formatAnswerDisplay = (ans) => {
      if (Array.isArray(ans)) return ans.join(", ");
      if (ans === "T") return "正确 (√)";
      if (ans === "F") return "错误 (×)";
      return ans;
    };

    // 异步加载题库核心逻辑
    const loadQuestionBank = async () => {
      loading.value = true;
      isSubmitted.value = false;
      selectedOptions.value = [];
      try {
        const res = await fetch(`./data/${currentBank.value}.json`);
        if (!res.ok) throw new Error("网络响应异常，未能成功抓取JSON资源");

        const data = await res.json();
        rawQuestions.value = data;

        if (isShuffle.value) {
          questions.value = shuffleArray([...rawQuestions.value]);
        } else {
          questions.value = [...rawQuestions.value];
        }

        const savedProgress = localStorage.getItem(
          `quiz_idx_${currentBank.value}`,
        );
        currentIndex.value = savedProgress ? parseInt(savedProgress, 10) : 0;

        if (currentIndex.value >= questions.value.length) {
          currentIndex.value = 0;
        }
      } catch (err) {
        console.error("题库加载失败:", err);
        questions.value = [];
        rawQuestions.value = [];
      } finally {
        loading.value = false;
      }
    };

    // Fisher-Yates 经典随机洗牌算法
    const shuffleArray = (array) => {
      for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
      }
      return array;
    };

    // 切换 乱序/顺序 模式核心逻辑
    const toggleShuffle = () => {
      isShuffle.value = !isShuffle.value;
      isSubmitted.value = false;
      selectedOptions.value = [];
      currentIndex.value = 0;
      localStorage.setItem(`quiz_idx_${currentBank.value}`, 0);

      if (isShuffle.value) {
        questions.value = shuffleArray([...rawQuestions.value]);
      } else {
        questions.value = [...rawQuestions.value];
      }
    };

    // 重置逻辑：当前科目答题进度完全清零
    const resetCurrentProgress = () => {
      if (
        confirm("确定要清空当前科目的历史刷题进度吗？（本次得分率也将归零）")
      ) {
        currentIndex.value = 0;
        correctCount.value = 0;
        attemptedCount.value = 0;
        isSubmitted.value = false;
        selectedOptions.value = [];
        localStorage.setItem(`quiz_idx_${currentBank.value}`, 0);
      }
    };

    // 科目改变处理
    const handleBankChange = () => {
      correctCount.value = 0;
      attemptedCount.value = 0;
      loadQuestionBank();
    };

    // 切换背题与练习模式
    const switchMode = (mode) => {
      quizMode.value = mode;
      isSubmitted.value = false;
      selectedOptions.value = [];
    };

    // 修改后的核心逻辑：处理用户选项点选（并实现即时自动触发判定）
    const handleSelectOption = (key) => {
      if (quizMode.value === "read") return;

      // 如果是多选题：允许自由勾选与取消勾选，不立刻锁死
      if (currentQuestion.value.type === "multi") {
        const position = selectedOptions.value.indexOf(key);
        if (position > -1) {
          selectedOptions.value.splice(position, 1);
        } else {
          selectedOptions.value.push(key);
        }
        // 当多选题有选中项时，即时展开对错状态与解析对照面板
        isSubmitted.value = selectedOptions.value.length > 0;
      }
      // 如果是单选题或判断题：点完立刻锁定，并展示答案对错与解析
      else {
        if (isSubmitted.value) return; // 已经出结果则不再响应点击
        selectedOptions.value = [key];
        triggerAutoSubmitLogic();
      }
    };

    // 内部通用逻辑：触发自动提交结算
    const triggerAutoSubmitLogic = () => {
      isSubmitted.value = true;
      attemptedCount.value++;

      if (isUserCorrect.value) {
        correctCount.value++;
      } else {
        if (!wrongPool.value.includes(currentQuestion.value.id)) {
          wrongPool.value.push(currentQuestion.value.id);
          localStorage.setItem(
            "quiz_wrong_cache_pool",
            JSON.stringify(wrongPool.value),
          );
        }
      }
    };

    // 动态回馈选项颜色属性
    const getOptionClass = (key) => {
      const isChosen = selectedOptions.value.includes(key);

      if (quizMode.value === "read") {
        const correctAns = currentQuestion.value.answer;
        const matched = Array.isArray(correctAns)
          ? correctAns.includes(key)
          : correctAns === key;
        return matched ? "state-correct" : "";
      }

      // 如果尚未触发表单结果判定（通常多选题没切题前属于此形态）
      if (!isSubmitted.value) {
        return isChosen ? "state-selected" : "";
      }

      const correctAns = currentQuestion.value.answer;
      const isActualCorrect = Array.isArray(correctAns)
        ? correctAns.includes(key)
        : correctAns === key;

      // 单选题、判断题或多选题最终清算态的高级色彩渲染
      if (isActualCorrect) return "state-correct";
      if (isChosen && !isActualCorrect) return "state-wrong";
      return "";
    };

    // 题目索引切换基石逻辑
    const stepMove = (step) => {
      // 核心细节兜底：如果是练习模式的多选题，且用户选了答案但还没计入得分率，在点击“下一题”时自动清算
      if (
        step === 1 &&
        quizMode.value === "practice" &&
        currentQuestion.value.type === "multi" &&
        selectedOptions.value.length > 0
      ) {
        // 多选题之前在 handleSelectOption 里没有让 attemptedCount 自增过，这里做最后一次结算
        attemptedCount.value++;
        if (isUserCorrect.value) {
          correctCount.value++;
        } else {
          if (!wrongPool.value.includes(currentQuestion.value.id)) {
            wrongPool.value.push(currentQuestion.value.id);
            localStorage.setItem(
              "quiz_wrong_cache_pool",
              JSON.stringify(wrongPool.value),
            );
          }
        }
      }

      const targetIdx = currentIndex.value + step;
      if (targetIdx >= 0 && targetIdx < questions.value.length) {
        currentIndex.value = targetIdx;
        isSubmitted.value = false;
        selectedOptions.value = [];
        localStorage.setItem(`quiz_idx_${currentBank.value}`, targetIdx);
      }
    };

    const goNext = () => stepMove(1);
    const goPrev = () => stepMove(-1);

    // 全局键盘快捷键响应机制
    const handleKeyDown = (event) => {
      if (
        ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)
      )
        return;

      const key = event.key.toUpperCase();

      if (currentQuestion.value && currentQuestion.value.options) {
        if (Object.keys(currentQuestion.value.options).includes(key)) {
          event.preventDefault();
          handleSelectOption(key);
          return;
        }
      }

      // 去除了 Enter 键的冲突逻辑，空格/右方向键无缝跳下一题
      if (event.key === " " || event.key === "ArrowRight") {
        if (currentIndex.value < questions.value.length - 1) {
          event.preventDefault();
          goNext();
        }
        return;
      }

      if (event.key === "ArrowLeft") {
        if (currentIndex.value > 0) {
          event.preventDefault();
          goPrev();
        }
      }
    };

    onMounted(() => {
      const storedWrong = localStorage.getItem("quiz_wrong_cache_pool");
      if (storedWrong) {
        wrongPool.value = JSON.parse(storedWrong);
      }
      loadQuestionBank();
      window.addEventListener("keydown", handleKeyDown);
    });

    onUnmounted(() => {
      window.removeEventListener("keydown", handleKeyDown);
    });

    return {
      currentBank,
      quizMode,
      questions,
      currentIndex,
      loading,
      selectedOptions,
      isSubmitted,
      currentQuestion,
      scorePercent,
      isUserCorrect,
      translateType,
      formatAnswerDisplay,
      handleBankChange,
      switchMode,
      handleSelectOption,
      getOptionClass,
      goNext,
      goPrev,
      wrongPool,
      isShuffle,
      toggleShuffle,
      resetCurrentProgress,
    };
  },
};
</script>

<style scoped>
/* 骨架与流式全自适应布局 */
.quiz-container {
  max-width: 680px;
  margin: 24px auto;
  padding: 0 14px;
  box-sizing: border-box;
}

/* 顶部玻璃卡片头部设计 */
.quiz-header {
  background: linear-gradient(135deg, #1e293b, #0f172a);
  color: #ffffff;
  padding: 22px;
  border-radius: 16px;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  margin-bottom: 20px;
}
.main-title {
  margin: 0 0 12px 0;
  font-size: 22px;
  text-align: center;
  font-weight: 700;
  letter-spacing: 0.5px;
}
.controls-grid {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.control-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}
.styled-select {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #334155;
  background-color: #1e293b;
  color: #f8fafc;
  outline: none;
  cursor: pointer;
}
.button-group {
  display: flex;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #334155;
}
.mode-btn {
  background: #1e293b;
  color: #94a3b8;
  border: none;
  padding: 6px 14px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}
.mode-btn.active {
  background: #3b82f6;
  color: #ffffff;
}

/* 乱序按钮样式设计 */
.toggle-btn {
  background: #1e293b;
  color: #e2e8f0;
  border: 1px solid #475569;
  padding: 6px 14px;
  border-radius: 8px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}
.toggle-btn.is-random {
  background: #8b5cf6;
  border-color: #8b5cf6;
  color: #ffffff;
}

/* 提示条组件 */
.keyboard-tip {
  text-align: center;
  font-size: 11px;
  color: #64748b;
  margin-top: 14px;
  border-top: 1px solid #1e293b;
  padding-top: 8px;
}
.keyboard-tip kbd {
  background: #334155;
  color: #f8fafc;
  padding: 1px 4px;
  border-radius: 3px;
  font-family: monospace;
  margin: 0 2px;
  display: inline-block;
}

/* 进度展现引擎 */
.meta-section {
  margin-bottom: 18px;
}
.meta-text {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  color: #475569;
  margin-bottom: 6px;
  flex-wrap: wrap;
  gap: 8px;
}

/* 重置清零按钮样式 */
.reset-btn {
  background: #f1f5f9;
  color: #64748b;
  border: 1px solid #cbd5e1;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  cursor: pointer;
  font-weight: 500;
  transition: all 0.2s;
}
.reset-btn:hover {
  background: #fee2e2;
  border-color: #fca5a5;
  color: #b91c1c;
}

.highlight {
  color: #3b82f6;
  font-weight: 600;
}
.progress-track {
  height: 6px;
  background: #e2e8f0;
  border-radius: 10px;
  overflow: hidden;
}
.progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #10b981, #059669);
  transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

/* 核心做题白板组件 */
.question-card {
  background: #ffffff;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
  padding: 24px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}
.card-badge-row {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}
.badge {
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 6px;
  font-weight: 600;
}
.type-badge {
  background: #eff6ff;
  color: #2563eb;
}
.wrong-badge {
  background: #fff7ed;
  color: #ea580c;
}
.question-text {
  font-size: 17px;
  color: #1e293b;
  line-height: 1.6;
  margin: 0 0 20px 0;
  font-weight: 600;
}

/* 拟物化选项交互清单 */
.options-container {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 22px;
}
.option-btn {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  cursor: pointer;
  text-align: left;
  font-size: 15px;
  transition: all 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}
.option-btn:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #cbd5e1;
}
.option-index {
  width: 26px;
  height: 26px;
  line-height: 26px;
  text-align: center;
  border-radius: 50%;
  background: #f1f5f9;
  color: #475569;
  font-weight: 700;
  margin-right: 12px;
  font-size: 13px;
  flex-shrink: 0;
}

/* 三态渲染样式覆盖 */
.state-selected {
  background: #eff6ff !important;
  border-color: #3b82f6 !important;
}
.state-selected .option-index {
  background: #3b82f6;
  color: #ffffff;
}

.state-correct {
  background: #f0fdf4 !important;
  border-color: #22c55e !important;
}
.state-correct .option-index {
  background: #22c55e;
  color: #ffffff;
}

.state-wrong {
  background: #fef2f2 !important;
  border-color: #ef4444 !important;
}
.state-wrong .option-index {
  background: #ef4444;
  color: #ffffff;
}

/* 底部按钮排布控制 */
.action-bar {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}
.nav-btn {
  padding: 10px 24px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  user-select: none;
}
.nav-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.next-btn {
  background: #3b82f6;
  color: #ffffff;
  border-color: #3b82f6;
  flex-grow: 1; /* 让下一题按钮等比例变宽填补空缺，更好点选 */
  text-align: center;
}

/* 解析抽屉美化 */
.explanation-section {
  background: #f8fafc;
  border-left: 4px solid #3b82f6;
  border-radius: 0 12px 12px 0;
  padding: 16px;
  margin-top: 18px;
}
.status-headline h3 {
  margin: 0 0 6px 0;
  font-size: 15px;
}
.success-text {
  color: #16a34a;
}
.danger-text {
  color: #dc2626;
}
.info-text {
  color: #2563eb;
}
.correct-answer-line {
  font-size: 14px;
  margin: 0 0 10px 0;
  color: #1e293b;
}
.ans-pill {
  background: #334155;
  color: #ffffff;
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 700;
  font-size: 12px;
}
.explanation-details .exp-title {
  font-size: 13px;
  font-weight: 600;
  margin: 0 0 4px 0;
  color: #475569;
}
.explanation-details .exp-text {
  font-size: 13px;
  color: #64748b;
  margin: 0;
  line-height: 1.5;
}

/* 加载菊花特效 */
.status-box {
  text-align: center;
  padding: 40px 0;
  color: #64748b;
  font-size: 14px;
}
.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #e2e8f0;
  border-top-color: #3b82f6;
  border-radius: 50%;
  margin: 0 auto 12px auto;
  animation: rotate 0.8s linear infinite;
}
@keyframes rotate {
  to {
    transform: rotate(360deg);
  }
}

/* 动效 */
.slide-fade-enter-active {
  transition: all 0.2s ease-out;
}
.slide-fade-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
</style>
