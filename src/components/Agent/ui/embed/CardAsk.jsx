import React, { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Checkbox } from 'ming-ui/antd-components';
import {
  AskReply,
  Body,
  Card,
  Custom,
  Footer,
  Header,
  Option,
  OptionList,
  Pager,
  PrimaryButton,
  Skel,
  Title,
} from './Ask';

// mingo_embed_card_ask 渲染器：新协议「向用户提问」卡片（旧协议 mingo_embed_data_ask 仍由 ./Ask 渲染，互不影响）。
// data = { questions:[{ id, header?, title, multiple?, options?:[{ label, desc?, isRecommended? }] }] }。
// 相比旧卡：头部展示 header（替换固定 icon）；选项支持灰色说明 desc；多选用 checkbox，「其他」填写后也显示为选中；
// 不传选项或选项为空时为纯输入题。「取消」= 不回答，只收起卡片（此时本轮已结束，不发请求）。
// 作答回传结构与旧卡一致（answers），由 card_ask_reply 发回。

// 卡片外层：docked 时随固定层一起收缩，题量过多时由卡片 Body 内部滚动
const CardWrap = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 0;
  > .askCard {
    min-height: 0;
    border-color: var(--color-border-primary);
    border-radius: 16px;
  }
  ${Header} {
    padding-inline: 16px;
  }
  ${Body} {
    padding-inline: 16px;
  }
  ${Footer} {
    gap: 12px;
    padding-inline: 16px;
  }
`;

const CardHeaderText = styled.span`
  min-width: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--color-text-secondary);
  word-break: break-word;
`;

const QuestionTitle = styled(Title)`
  margin-bottom: 4px;
  font-size: 15px;
  font-weight: bold;
`;

const OptionText = styled.span`
  flex: 1;
  min-width: 0;
  font-size: 13px;
  line-height: 22px;
  word-break: break-word;
  .optionLabel {
    font-weight: bold;
    color: var(--color-text-title);
  }
  .optionDesc {
    margin-left: 8px;
    color: var(--color-text-secondary);
  }
`;

const RecommendBadge = styled.span`
  flex-shrink: 0;
  height: 20px;
  padding: 0 4px;
  border-radius: 5px;
  font-size: 11px;
  line-height: 20px;
  color: var(--color-mingo);
  background: var(--color-mingo-transparent);
`;

const OptionMarker = styled.span`
  flex-shrink: 0;
  font-size: 14px;
  line-height: 22px;
  color: var(--color-text-tertiary);
`;

// 多选「其他」行：checkbox + 输入框，填写内容后显示为选中
const CustomRow = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 8px;
  padding: 0 0 0 12px;
  border: 1px solid ${({ $active }) => ($active ? 'var(--color-mingo)' : 'var(--color-border-secondary)')};
  border-radius: 5px;
  background: ${({ $active }) => ($active ? 'var(--color-mingo-transparent-light)' : 'var(--color-background-card)')};
  transition:
    border-color 0.18s ease,
    background 0.18s ease;
  .customCheck {
    flex-shrink: 0;
    padding-top: 7px;
  }
  textarea {
    margin-top: 0;
    padding-left: 0;
    border: 0;
    background: transparent;
  }
`;

const InputOnly = styled(Custom)`
  height: 80px;
  min-height: 80px;
  max-height: 160px;
`;

const CancelLink = styled.span`
  margin-right: auto;
  margin-inline-start: 8px;
  font-size: 13px;
  line-height: 20px;
  color: var(--color-text-tertiary);
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      color: var(--color-text-primary);
    }
  }
`;

const CardSkipButton = styled.button`
  height: 32px;
  padding: 0 18px;
  border: 1px solid var(--color-border-primary);
  border-radius: 999px;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 13px;
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      color: var(--color-text-primary);
    }
  }
`;

const CardPrimaryButton = styled(PrimaryButton)`
  font-size: 13px;
  &:disabled {
    opacity: 0.3;
    cursor: not-allowed;
    background: var(--color-mingo);
  }
`;

// checkbox 只做选中态展示，点击由所在行处理：antd Checkbox 是 label 包 input，直接点会触发两次 click 冒泡到行上而互相抵消
const CHECKBOX_STYLE = { pointerEvents: 'none' };
const CHECKBOX_CHECKED_STYLES = {
  icon: { background: 'var(--color-mingo)', borderColor: 'var(--color-mingo)' },
};

function normalizeQuestions(data) {
  const list = data && Array.isArray(data.questions) ? data.questions : [];

  return list
    .filter(q => q && (q.title || (Array.isArray(q.options) && q.options.length)))
    .map((q, qi) => ({
      id: q.id || `q${qi + 1}`,
      header: q.header || q.category || '',
      title: q.title || '',
      multiple: !!q.multiple,
      options: (Array.isArray(q.options) ? q.options : [])
        .filter(o => o && o.label)
        .map(o => ({ label: o.label, desc: o.desc || '', recommended: !!o.isRecommended })),
    }));
}

function MingoCheckbox({ checked, className }) {
  return (
    <Checkbox
      className={className}
      style={CHECKBOX_STYLE}
      checked={checked}
      styles={checked ? CHECKBOX_CHECKED_STYLES : undefined}
    />
  );
}

MingoCheckbox.propTypes = {
  checked: PropTypes.bool,
  className: PropTypes.string,
};

// 输入框随内容自增高度，超过上限后内部滚动
function autoGrow(el, maxHeight) {
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
}

export default function CardAsk({ data, docked = false, respond, onStop }) {
  const questions = useMemo(() => normalizeQuestions(data), [data]);
  const [current, setCurrent] = useState(0);
  const submittedRef = useRef(false);
  // answers 按题目位置 index 键入（上游 id 可能重复）：{ [index]: { selected: string[](label), custom: string } }
  const [answers, setAnswers] = useState({});
  const advanceTimer = useRef(null);

  useEffect(() => () => clearTimeout(advanceTimer.current), []);

  if (!questions.length) return null;

  const multi = questions.length > 1;
  const q = questions[current];
  const ans = answers[current] || { selected: [], custom: '' };
  const isLast = current >= questions.length - 1;
  const inputOnly = !q.options.length;
  const hasAnswer = ans.selected.length > 0 || !!ans.custom.trim();

  function patch(idx, next) {
    setAnswers(prev => ({ ...prev, [idx]: { selected: [], custom: '', ...prev[idx], ...next } }));
  }

  function goNext() {
    if (advanceTimer.current) {
      clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }

    setCurrent(c => Math.min(c + 1, questions.length - 1));
  }

  function goPrev() {
    if (current > 0) setCurrent(c => c - 1);
  }

  // 收集回传：每题保留占位；未选且未填视为跳过。answersOverride 供「点选即提交」传入刚选的结果
  function collect(skipCurrent, answersOverride) {
    const src = answersOverride || answers;

    return questions.map((item, idx) => {
      const a = src[idx] || { selected: [], custom: '' };
      const selected = Array.isArray(a.selected) ? a.selected : [];
      const custom = (a.custom || '').trim();
      const skipped = (skipCurrent && idx === current) || (!selected.length && !custom);

      return {
        id: item.id,
        title: item.title,
        selected: skipped ? [] : selected,
        custom: skipped ? '' : custom,
        skipped,
      };
    });
  }

  function submit(skipCurrent, answersOverride) {
    if (submittedRef.current || !respond) return;
    submittedRef.current = true;
    respond(collect(skipCurrent, answersOverride));
  }

  function handlePick(option) {
    if (q.multiple) {
      const has = ans.selected.includes(option.label);

      patch(current, {
        selected: has ? ans.selected.filter(l => l !== option.label) : [...ans.selected, option.label],
      });
      return;
    }

    // 单选：互斥并清空「其他」；非末题自动进入下一题，末题点选即提交
    patch(current, { selected: [option.label], custom: '' });

    if (!isLast) {
      advanceTimer.current = setTimeout(goNext, 220);
    } else {
      const answered = { ...answers, [current]: { selected: [option.label], custom: '' } };

      advanceTimer.current = setTimeout(() => submit(false, answered), 220);
    }
  }

  function handleCustom(value) {
    // 单选时手动输入清掉预置项选中；多选保留已选项
    patch(current, q.multiple ? { custom: value } : { selected: [], custom: value });
  }

  // 取消：不回答，只收起卡片
  function handleCancel() {
    if (submittedRef.current || !onStop) return;
    submittedRef.current = true;
    onStop();
  }

  function handleSkip() {
    if (isLast) {
      submit(true);
    } else {
      patch(current, { selected: [], custom: '' });
      goNext();
    }
  }

  const customInput = (
    <Custom
      key={`custom-${current}`}
      $active={!!ans.custom}
      rows={1}
      value={ans.custom}
      placeholder={_l('其他（输入您的回答）')}
      onChange={e => {
        autoGrow(e.target, 100);
        handleCustom(e.target.value);
      }}
    />
  );

  return (
    <CardWrap>
      <Card className="askCard" $docked={docked}>
        <Header>
          <CardHeaderText>{q.header}</CardHeaderText>
          {multi && (
            <Pager>
              <Icon icon="arrow_back" className={current === 0 ? 'disabled' : ''} onClick={goPrev} />
              <span>{`${current + 1}/${questions.length}`}</span>
              <Icon icon="arrow_forward" className={isLast ? 'disabled' : ''} onClick={() => !isLast && goNext()} />
            </Pager>
          )}
        </Header>

        <Body $docked={docked}>
          <QuestionTitle>{q.title}</QuestionTitle>

          {inputOnly ? (
            <InputOnly
              key={`input-${current}`}
              $active={!!ans.custom}
              value={ans.custom}
              placeholder={_l('输入您的回答')}
              onChange={e => {
                autoGrow(e.target, 160);
                handleCustom(e.target.value);
              }}
            />
          ) : (
            <>
              <OptionList key={`options-${current}`}>
                {q.options.map((option, oi) => {
                  const active = ans.selected.includes(option.label);

                  return (
                    <Option key={`${current}-${oi}`} $active={active} onClick={() => handlePick(option)}>
                      {q.multiple ? <MingoCheckbox checked={active} /> : <OptionMarker>{oi + 1}</OptionMarker>}
                      <OptionText>
                        <span className="optionLabel">{option.label}</span>
                        {option.desc && <span className="optionDesc">{option.desc}</span>}
                      </OptionText>
                      {option.recommended && <RecommendBadge>{_l('推荐')}</RecommendBadge>}
                    </Option>
                  );
                })}
              </OptionList>
              {q.multiple ? (
                <CustomRow $active={!!ans.custom}>
                  <MingoCheckbox className="customCheck" checked={!!ans.custom} />
                  {customInput}
                </CustomRow>
              ) : (
                customInput
              )}
            </>
          )}
        </Body>

        <Footer>
          {docked && onStop && <CancelLink onClick={handleCancel}>{_l('取消')}</CancelLink>}
          {multi && (
            <CardSkipButton type="button" onClick={handleSkip}>
              {_l('跳过')}
            </CardSkipButton>
          )}
          <CardPrimaryButton type="button" disabled={!hasAnswer} onClick={() => (isLast ? submit(false) : goNext())}>
            {isLast ? _l('提交') : _l('下一个')}
          </CardPrimaryButton>
        </Footer>
      </Card>
    </CardWrap>
  );
}

CardAsk.propTypes = {
  data: PropTypes.object,
  docked: PropTypes.bool,
  respond: PropTypes.func,
  onStop: PropTypes.func,
};

export function CardAskReply({ data }) {
  return <AskReply data={data} compact />;
}

CardAskReply.propTypes = {
  data: PropTypes.object,
};

// 流式骨架：围栏已出现、JSON 未流完时占住底部
export function CardAskSkeleton({ docked = true }) {
  return (
    <CardWrap>
      <Card className="askCard" $docked={docked}>
        <Header>
          <Skel $h={18} $w="40%" $r={6} />
        </Header>
        <Body $docked={docked}>
          <Skel $h={22} $w="70%" $r={6} style={{ marginTop: 10 }} />
          <OptionList>
            <Skel $h={40} $delay={120} />
            <Skel $h={40} $delay={240} />
            <Skel $h={40} $delay={360} />
          </OptionList>
          <Skel $h={36} $delay={480} style={{ marginTop: 10 }} />
        </Body>
        <Footer>
          <Skel $h={20} $w="56px" $r={6} $delay={600} />
          <Skel $h={32} $w="82px" $r={999} $delay={600} />
        </Footer>
      </Card>
    </CardWrap>
  );
}

CardAskSkeleton.propTypes = {
  docked: PropTypes.bool,
};
