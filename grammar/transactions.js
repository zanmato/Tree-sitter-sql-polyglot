export default {

  // A transaction closed in the same input wins over the same statements read
  // one by one as transaction_statement.
  transaction: $ => prec.dynamic(1, seq(
    choice(
      seq(
        $.keyword_begin,
        optional(
          choice(
            $.keyword_transaction,
            $.keyword_work,
          ),
        ),
      ),
      seq(
        $.keyword_start,
        $.keyword_transaction,
        optional(
          seq(
            $.transaction_mode,
            repeat(
              seq(
                optional(','),
                $.transaction_mode,
              ),
            ),
          ),
        ),
      ),
    ),
    optional(';'),
    repeat(
      seq(
        $.statement,
        ';'
      ),
    ),
    choice(
      $._commit,
      $._rollback,
    ),
  )),

  // ANSI transaction control on its own: START TRANSACTION, COMMIT and
  // ROLLBACK, each sent as a separate statement.
  transaction_statement: $ => choice(
    seq(
      $.keyword_start,
      $.keyword_transaction,
      // The same list the transaction block takes, so the two stay one
      // decision until the statement ends
      optional(
        seq(
          $.transaction_mode,
          repeat(
            seq(
              optional(','),
              $.transaction_mode,
            ),
          ),
        ),
      ),
    ),
    seq(
      choice($.keyword_commit, $.keyword_rollback),
      optional(choice($.keyword_transaction, $.keyword_work)),
      optional(seq($.keyword_and, optional($.keyword_no), $.keyword_chain)),
    ),
  ),

  // ANSI <transaction mode>: isolation level or access mode
  transaction_mode: $ => choice(
    seq(
      $.keyword_isolation,
      $.keyword_level,
      choice(
        $.keyword_serializable,
        seq($.keyword_repeatable, $.keyword_read),
        seq($.keyword_read, $.keyword_committed),
        seq($.keyword_read, $.keyword_uncommitted),
      ),
    ),
    seq($.keyword_read, $.keyword_only),
    seq($.keyword_read, $.keyword_write),
  ),

  _commit: $ => seq(
    $.keyword_commit,
    optional(
      choice(
        $.keyword_transaction,
        $.keyword_work,
      ),
    ),
  ),

  _rollback: $ => seq(
    $.keyword_rollback,
    optional(
      choice(
        $.keyword_transaction,
        $.keyword_work,
      ),
    ),
  ),

  _transaction_statement: $ => choice(
    $.savepoint_statement,
    $.release_savepoint_statement,
    $.rollback_to_savepoint_statement,
  ),

  savepoint_statement: $ => seq(
    $.keyword_savepoint,
    field('name', $.identifier),
  ),

  release_savepoint_statement: $ => seq(
    $.keyword_release,
    optional($.keyword_savepoint),
    field('name', $.identifier),
  ),

  rollback_to_savepoint_statement: $ => seq(
    $.keyword_rollback,
    optional(
      choice(
        $.keyword_transaction,
        $.keyword_work,
      ),
    ),
    $.keyword_to,
    optional($.keyword_savepoint),
    field('name', $.identifier),
  ),

};
