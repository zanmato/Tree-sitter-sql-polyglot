import { optional_parenthesis, wrapped_in_parenthesis } from "../helpers.js";

import create_rules from "./create.js";
import alter_rules from "./alter.js";
import drop_rules from "./drop.js";
import rename_rules from "./rename.js";
import merge_rules from "./merge.js";
import comment_rules from "./comment.js";
import delete_rules from "./delete.js";
import insert_rules from "./insert.js";
import update_rules from "./update.js";
import truncate_rules from "./truncate.js";
import select_rules from "./select.js";
import set_rules from "./set.js";
import refresh_rules from "./refresh.js";
import show_rules from "./show.js";
import grant_rules from "./grant.js";

export default {

  // Strict ANSI base: no EXPLAIN prefix (EXPLAIN is not ISO SQL). Dialects that
  // support it re-add the prefix in their own statement override.
  statement: $ => seq(
    choice(
      $._ddl_statement,
      $._dml_write,
      optional_parenthesis($._dml_read),
      $._transaction_statement,
      $.declare_cursor_statement,
      $.call_statement,
      // ANSI <table value constructor> as a query of its own
      $.values,
    ),
  ),

  // ANSI CALL routine(arguments)
  call_statement: $ => seq(
    $.keyword_call,
    $.invocation,
  ),

  // ANSI DECLARE CURSOR (ISO E121, Core): DECLARE name [[NO] SCROLL] CURSOR
  // FOR query. Kept minimal; dialects extend with their own options
  // (WITH HOLD, BINARY, INSENSITIVE, …) in their statement overrides.
  declare_cursor_statement: $ => seq(
    $.keyword_declare,
    field('name', $.identifier),
    optional(seq(optional($.keyword_no), $.keyword_scroll)),
    $.keyword_cursor,
    $.keyword_for,
    $._dml_read,
  ),

  ...create_rules,
  ...alter_rules,
  ...drop_rules,
  ...rename_rules,
  ...merge_rules,
  ...comment_rules,
  ...refresh_rules,
  ...delete_rules,
  ...insert_rules,
  ...update_rules,
  ...truncate_rules,
  ...select_rules,
  ...set_rules,
  ...show_rules,
  ...grant_rules,

  // COMMENT ON is deliberately NOT wired here: it is not ISO SQL, and the
  // base grammar stays strict ANSI (see tools/coverage-probes.yml purity rule).
  // Dialects that support it wire $.comment_statement into their own
  // _ddl_statement overrides.
  _ddl_statement: $ => choice(
    $._create_statement,
    $._alter_statement,
    $._drop_statement,
    $._rename_statement,
    $._merge_statement,
    $._refresh_statement,
    $.set_statement,
    $.grant_statement,
    $.revoke_statement,
  ),

  _dml_write: $ => seq(
    optional($._cte),
    choice(
      $._delete_statement,
      $._insert_statement,
      $._update_statement,
      $._truncate_statement,
    ),
  ),

  _dml_read: $ => seq(
    optional(optional_parenthesis($._cte)),
    optional_parenthesis(
      choice(
        $._select_statement,
        $.set_operation,
      ),
    ),
  ),

  _refresh_statement: $ => $.refresh_materialized_view,

};
