import { comma_list } from "../helpers.js";

export default {

  set_statement: $ => seq(
    $.keyword_set,
    choice(
      seq($.keyword_constraints, choice($.keyword_all, comma_list($.identifier, true)), choice($.keyword_deferred, $.keyword_immediate)),
      seq($.keyword_transaction, $._transaction_mode),
      seq($.keyword_transaction, $.keyword_snapshot, $._transaction_mode),
      seq($.keyword_session, $.keyword_characteristics, $.keyword_as, $.keyword_transaction, $._transaction_mode),
    ),
  ),

  // ANSI: one or more transaction modes, separated by commas
  _transaction_mode: $ => comma_list($.transaction_mode, true),

  reset_statement: $ => seq(
    $.keyword_reset,
    choice(
      $.object_reference,
      $.keyword_all,
      seq($.keyword_session, $.keyword_authorization),
      $.keyword_role,
    ),
  ),

  use_statement: $ => seq(
    $.keyword_use,
    optional(choice($.keyword_database, $.keyword_schema, $.keyword_catalog)),
    $.object_reference,
  ),

};
