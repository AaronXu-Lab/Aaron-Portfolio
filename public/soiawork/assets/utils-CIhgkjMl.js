import{B as s}from"./BizException-k6bgxOdi.js";function u(n,t){const e=String(n);if(!/^\d+$/.test(e))return`${t} ${e}`;const a=e.padStart(3,"0");return`${t} ${a.slice(0,-2)}.${a.slice(-2)}`}function p(n){return n instanceof Error?n.message:"积分购买暂不可用，请稍后重试"}function d(n){return n instanceof s&&["FORBIDDEN","UNAUTHORIZED"].includes(n.code)}function c(n){return n.paymentStatus==="paid"?n.qualifyingPaymentChannel:n.activePaymentChannel}function r(n,t){const e=c(t)??"未选择",a=`积分订单售后 ${t.orderId}`,o=`Tenant：${n}
订单号：${t.orderId}
支付渠道：${e}

请描述需要协助的问题：`;return`mailto:support@example.invalid?subject=${encodeURIComponent(a)}&body=${encodeURIComponent(o)}`}export{d as a,p as e,u as m,c as p,r as s};
