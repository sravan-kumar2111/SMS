const FEE_NOTIFICATION_TYPES = {
  FEE_PAYMENT_SUCCESS: "FEE_PAYMENT_SUCCESS",
  PAYMENT_RECEIVED: "PAYMENT_RECEIVED",
  PARTIAL_PAYMENT: "PARTIAL_PAYMENT",
  FEE_DUE_REMINDER: "FEE_DUE_REMINDER",
  FEE_OVERDUE: "FEE_OVERDUE",
  PAYMENT_FAILED: "PAYMENT_FAILED",
  PAYMENT_PENDING: "PAYMENT_PENDING",
  RECEIPT_GENERATED: "RECEIPT_GENERATED",
  FEE_FULLY_PAID: "FEE_FULLY_PAID",
  EXCESS_PAYMENT: "EXCESS_PAYMENT",
  REFUND_PROCESSED: "REFUND_PROCESSED",
  LATE_FEE_APPLIED: "LATE_FEE_APPLIED",
};

const FEE_NOTIFICATION_PRIORITY = {
  LOW: "LOW",
  MEDIUM: "MEDIUM",
  HIGH: "HIGH",
  URGENT: "URGENT",
};

const FEE_NOTIFICATION_USER_TYPE = {
  PARENT: "PARENT",
  STUDENT: "STUDENT",
};

function buildFeeTemplate(title, message) {
  return { title, message };
}

const feeNotificationTemplates = {
  [FEE_NOTIFICATION_TYPES.FEE_PAYMENT_SUCCESS]: (ctx) =>
    buildFeeTemplate(
      "Fee Payment Successful",
      `Your fee payment of \u20B9${ctx.amount} has been successfully received for ${ctx.studentName}. Receipt No: ${ctx.receiptNo || "N/A"}. Thank you for your payment.`
    ),

  [FEE_NOTIFICATION_TYPES.PAYMENT_RECEIVED]: (ctx) =>
    buildFeeTemplate(
      "Payment Received",
      `A payment of \u20B9${ctx.amount} has been received for ${ctx.studentName}'s fee via ${ctx.paymentMode || "N/A"}. Receipt No: ${ctx.receiptNo || "N/A"}.`
    ),

  [FEE_NOTIFICATION_TYPES.PARTIAL_PAYMENT]: (ctx) =>
    buildFeeTemplate(
      "Partial Fee Payment",
      `Your partial fee payment of \u20B9${ctx.amount} has been received. Outstanding balance: \u20B9${ctx.balanceAmount}.`
    ),

  [FEE_NOTIFICATION_TYPES.FEE_DUE_REMINDER]: (ctx) =>
    buildFeeTemplate(
      "Fee Payment Reminder",
      `Dear Parent, the fee of \u20B9${ctx.dueAmount} for ${ctx.studentName} is due on ${ctx.dueDate || "N/A"}. Kindly complete the payment before the due date.`
    ),

  [FEE_NOTIFICATION_TYPES.FEE_OVERDUE]: (ctx) =>
    buildFeeTemplate(
      "Fee Overdue",
      `Your fee payment of \u20B9${ctx.dueAmount} is overdue. Please make the payment immediately to avoid late fees.`
    ),

  [FEE_NOTIFICATION_TYPES.PAYMENT_FAILED]: (ctx) =>
    buildFeeTemplate(
      "Payment Failed",
      `Your fee payment of \u20B9${ctx.amount} could not be processed. Please try again.`
    ),

  [FEE_NOTIFICATION_TYPES.PAYMENT_PENDING]: (ctx) =>
    buildFeeTemplate(
      "Payment Pending",
      `Your online payment of \u20B9${ctx.amount} is pending verification.`
    ),

  [FEE_NOTIFICATION_TYPES.RECEIPT_GENERATED]: (ctx) =>
    buildFeeTemplate(
      "Receipt Available",
      `Your payment receipt has been generated successfully. Receipt No: ${ctx.receiptNo || "N/A"}.`
    ),

  [FEE_NOTIFICATION_TYPES.FEE_FULLY_PAID]: (ctx) =>
    buildFeeTemplate(
      "Fee Cleared",
      `All fee dues for ${ctx.studentName} have been cleared successfully.`
    ),

  [FEE_NOTIFICATION_TYPES.EXCESS_PAYMENT]: (ctx) =>
    buildFeeTemplate(
      "Excess Payment Received",
      `An excess payment of \u20B9${ctx.amount} has been received and will be adjusted against future fees.`
    ),

  [FEE_NOTIFICATION_TYPES.REFUND_PROCESSED]: (ctx) =>
    buildFeeTemplate(
      "Refund Processed",
      `Your refund of \u20B9${ctx.amount} has been processed successfully.`
    ),

  [FEE_NOTIFICATION_TYPES.LATE_FEE_APPLIED]: (ctx) =>
    buildFeeTemplate(
      "Late Fee Applied",
      `A late fee of \u20B9${ctx.lateFee} has been added. Total payable amount is \u20B9${ctx.totalAmount}.`
    ),
};

function getFeeNotificationPriority(type) {
  const priorityMap = {
    [FEE_NOTIFICATION_TYPES.FEE_PAYMENT_SUCCESS]: FEE_NOTIFICATION_PRIORITY.MEDIUM,
    [FEE_NOTIFICATION_TYPES.PAYMENT_RECEIVED]: FEE_NOTIFICATION_PRIORITY.MEDIUM,
    [FEE_NOTIFICATION_TYPES.PARTIAL_PAYMENT]: FEE_NOTIFICATION_PRIORITY.MEDIUM,
    [FEE_NOTIFICATION_TYPES.FEE_DUE_REMINDER]: FEE_NOTIFICATION_PRIORITY.HIGH,
    [FEE_NOTIFICATION_TYPES.FEE_OVERDUE]: FEE_NOTIFICATION_PRIORITY.URGENT,
    [FEE_NOTIFICATION_TYPES.PAYMENT_FAILED]: FEE_NOTIFICATION_PRIORITY.HIGH,
    [FEE_NOTIFICATION_TYPES.PAYMENT_PENDING]: FEE_NOTIFICATION_PRIORITY.MEDIUM,
    [FEE_NOTIFICATION_TYPES.RECEIPT_GENERATED]: FEE_NOTIFICATION_PRIORITY.LOW,
    [FEE_NOTIFICATION_TYPES.FEE_FULLY_PAID]: FEE_NOTIFICATION_PRIORITY.LOW,
    [FEE_NOTIFICATION_TYPES.EXCESS_PAYMENT]: FEE_NOTIFICATION_PRIORITY.MEDIUM,
    [FEE_NOTIFICATION_TYPES.REFUND_PROCESSED]: FEE_NOTIFICATION_PRIORITY.MEDIUM,
    [FEE_NOTIFICATION_TYPES.LATE_FEE_APPLIED]: FEE_NOTIFICATION_PRIORITY.HIGH,
  };
  return priorityMap[type] || FEE_NOTIFICATION_PRIORITY.MEDIUM;
}

function getFeeScreenName(type) {
  const screenMap = {
    [FEE_NOTIFICATION_TYPES.FEE_PAYMENT_SUCCESS]: "Fees",
    [FEE_NOTIFICATION_TYPES.PAYMENT_RECEIVED]: "Fees",
    [FEE_NOTIFICATION_TYPES.PARTIAL_PAYMENT]: "Fees",
    [FEE_NOTIFICATION_TYPES.FEE_DUE_REMINDER]: "Fees",
    [FEE_NOTIFICATION_TYPES.FEE_OVERDUE]: "Fees",
    [FEE_NOTIFICATION_TYPES.PAYMENT_FAILED]: "Fees",
    [FEE_NOTIFICATION_TYPES.PAYMENT_PENDING]: "Fees",
    [FEE_NOTIFICATION_TYPES.RECEIPT_GENERATED]: "Receipt",
    [FEE_NOTIFICATION_TYPES.FEE_FULLY_PAID]: "Fees",
    [FEE_NOTIFICATION_TYPES.EXCESS_PAYMENT]: "Fees",
    [FEE_NOTIFICATION_TYPES.REFUND_PROCESSED]: "Fees",
    [FEE_NOTIFICATION_TYPES.LATE_FEE_APPLIED]: "Fees",
  };
  return screenMap[type] || "Fees";
}

module.exports = {
  FEE_NOTIFICATION_TYPES,
  FEE_NOTIFICATION_PRIORITY,
  FEE_NOTIFICATION_USER_TYPE,
  feeNotificationTemplates,
  getFeeNotificationPriority,
  getFeeScreenName,
};
