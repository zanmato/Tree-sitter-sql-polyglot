import mysql from '../mysql/grammar.js';
import { comma_list, make_keyword } from '../grammar/helpers.js';
import mariadb_temporal_rules from './grammar/temporal.js';
import mariadb_versioning_rules from './grammar/versioning.js';
import mariadb_returning_rules from './grammar/returning.js';
import mariadb_package_rules from './grammar/package.js';
import mariadb_invisible_rules from './grammar/invisible.js';

export default grammar(mysql, {
  name: 'mariadb_sql',

  conflicts: $ => [
    // Standalone transaction control and the transaction block share
    // their opening until the statement ends (base transaction_statement).
    [$.transaction, $.transaction_statement],
    [$.object_reference, $._qualified_field],
    [$.field, $._qualified_field],
    [$._column, $._qualified_field],
    [$.object_reference],
    // Local shift/reduce ambiguity shared with like_expression's optional
    // ESCAPE tail; kept in sync with the base grammar's conflicts.
    [$.between_expression, $.binary_expression, $.like_expression],
    [$.create_function],
    [$.list, $.grouping_set],
    [$.list, $.rollup_element],
    [$.list, $.cube_element],
    [$._function_return, $.return_statement],
    [$._qualified_field, $.set_assignment],
    [$.alter_partition],
    [$.declare_statement, $.declare_cursor_statement, $.declare_condition_statement, $.declare_handler_statement],
    [$.statement, $.declare_handler_statement],
    // FOR after a relation is ambiguous: FOR SYSTEM_TIME (temporal clause,
    // inside relation) vs FOR UPDATE/SHARE (locking clause, after the from).
    // GLR must explore both until SYSTEM_TIME/UPDATE disambiguates.
    [$.relation],
  ],

  rules: {

    // MariaDB reads a table value constructor as a query of its own:
    // VALUES (1, 'a'), (2, 'b')
    statement: ($, previous) => choice(previous, $.values),

    // MySQL's FROM plus the ANSI OFFSET … FETCH paging MariaDB supports
    // (10.6+), FETCH FIRST n ROWS WITH TIES included
    from: $ => prec.right(seq(
      $.keyword_from,
      optional($.keyword_only),
      comma_list($.relation, true),
      optional($.index_hint),
      repeat(
        choice(
          $.join,
          $.cross_join,
          $.lateral_join,
          $.lateral_cross_join,
        ),
      ),
      optional($.where),
      optional($.group_by),
      optional($.having),
      optional($.window_clause),
      optional($.order_by),
      optional(choice($.limit, $.offset_fetch_clause)),
      optional($.into_outfile),
    )),

    _create_statement: $ => seq(
      choice(
        $.create_table,
        $.create_view,
        $.create_materialized_view,
        $.create_index,
        $.create_function,
        $.create_procedure,
        $.create_type,
        $.create_database,
        $.create_role,
        $.create_sequence,
        $.create_trigger,
        $.create_event,
        $.create_package,
        $.create_package_body,
        prec.left(seq(
          $.create_schema,
          repeat($._create_statement),
        )),
      ),
    ),

    // MariaDB-specific keywords (dialect-local redefinitions for correct scoping)
    keyword_system:      _ => token(prec(1, make_keyword("system"))),
    keyword_system_time: _ => token(prec(1, make_keyword("system_time"))),
    keyword_versioning:  _ => token(prec(1, make_keyword("versioning"))),
    keyword_period:      _ => token(prec(1, make_keyword("period"))),
    keyword_package:     _ => token(prec(1, make_keyword("package"))),
    keyword_body:        _ => token(prec(1, make_keyword("body"))),
    keyword_invisible:   _ => token(prec(1, make_keyword("invisible"))),
    keyword_visible:     _ => token(prec(1, make_keyword("visible"))),
    keyword_version:     _ => token(prec(1, make_keyword("version"))),

    ...mariadb_temporal_rules,
    ...mariadb_versioning_rules,
    ...mariadb_returning_rules,
    ...mariadb_package_rules,
    ...mariadb_invisible_rules,

  },
});
