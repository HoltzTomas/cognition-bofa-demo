package com.bofa.demo.transaction;

import java.math.BigDecimal;
import java.util.Currency;

public class TransactionValidator {
  public boolean isValidTransfer(BigDecimal amount, Currency currency, String sourceAccount, String destinationAccount) {
    if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
      return false;
    }

    if (!Currency.getInstance("USD").equals(currency)) {
      return false;
    }

    return sourceAccount != null
        && destinationAccount != null
        && !sourceAccount.equals(destinationAccount);
  }
}
