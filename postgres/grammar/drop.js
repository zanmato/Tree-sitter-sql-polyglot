import { comma_list } from "../../grammar/helpers.js";

// PostgreSQL drops several objects at once, takes argument lists for
// routines, and has object kinds the ANSI base does not know.
export default {

  drop_extension: $ => seq(
    $.keyword_drop,
    $.keyword_extension,
    optional($._if_exists),
    comma_list($.identifier, true),
    optional(choice($.keyword_cascade, $.keyword_restrict)),
  ),

  drop_table: $ => seq(
    $.keyword_drop,
    $.keyword_table,
    optional($._if_exists),
    comma_list($.object_reference, true),
    optional($._drop_behavior),
  ),

  drop_view: $ => seq(
    $.keyword_drop,
    $.keyword_view,
    optional($._if_exists),
    comma_list($.object_reference, true),
    optional($._drop_behavior),
  ),

  drop_materialized_view: $ => seq(
    $.keyword_drop,
    $.keyword_materialized,
    $.keyword_view,
    optional($._if_exists),
    comma_list($.object_reference, true),
    optional($._drop_behavior),
  ),

  drop_schema: $ => seq(
    $.keyword_drop,
    $.keyword_schema,
    optional($._if_exists),
    comma_list($.identifier, true),
    optional($._drop_behavior),
  ),

  drop_type: $ => seq(
    $.keyword_drop,
    $.keyword_type,
    optional($._if_exists),
    comma_list($.object_reference, true),
    optional($._drop_behavior),
  ),

  drop_sequence: $ => seq(
    $.keyword_drop,
    $.keyword_sequence,
    optional($._if_exists),
    comma_list($.object_reference, true),
    optional($._drop_behavior),
  ),

  // DROP INDEX [CONCURRENTLY] [IF EXISTS] [schema.]name [, …] [CASCADE | RESTRICT]
  drop_index: $ => seq(
    $.keyword_drop,
    $.keyword_index,
    optional($.keyword_concurrently),
    optional($._if_exists),
    comma_list($.object_reference, true),
    optional($._drop_behavior),
  ),

  drop_function: $ => seq(
    $.keyword_drop,
    $.keyword_function,
    optional($._if_exists),
    comma_list($._drop_routine_target, true),
    optional($._drop_behavior),
  ),

  drop_procedure: $ => seq(
    $.keyword_drop,
    $.keyword_procedure,
    optional($._if_exists),
    comma_list($._drop_routine_target, true),
    optional($._drop_behavior),
  ),

  // name [(argument types)]
  _drop_routine_target: $ => prec.right(seq(
    $.object_reference,
    optional($.function_arguments),
  )),

  // DROP TRIGGER [IF EXISTS] name ON table [CASCADE | RESTRICT]
  drop_trigger: $ => seq(
    $.keyword_drop,
    $.keyword_trigger,
    optional($._if_exists),
    $.identifier,
    $.keyword_on,
    $.object_reference,
    optional($._drop_behavior),
  ),

  drop_event_trigger: $ => seq(
    $.keyword_drop,
    $.keyword_event,
    $.keyword_trigger,
    optional($._if_exists),
    $.identifier,
    optional($._drop_behavior),
  ),

  drop_policy: $ => seq(
    $.keyword_drop,
    $.keyword_policy,
    optional($._if_exists),
    $.identifier,
    $.keyword_on,
    $.object_reference,
    optional($._drop_behavior),
  ),

  drop_rule: $ => seq(
    $.keyword_drop,
    $.keyword_rule,
    optional($._if_exists),
    $.identifier,
    $.keyword_on,
    $.object_reference,
    optional($._drop_behavior),
  ),

  drop_domain: $ => seq(
    $.keyword_drop,
    $.keyword_domain,
    optional($._if_exists),
    comma_list($.object_reference, true),
    optional($._drop_behavior),
  ),

  drop_aggregate: $ => seq(
    $.keyword_drop,
    $.keyword_aggregate,
    optional($._if_exists),
    comma_list($._drop_routine_target, true),
    optional($._drop_behavior),
  ),

  drop_foreign_table: $ => seq(
    $.keyword_drop,
    $.keyword_foreign,
    $.keyword_table,
    optional($._if_exists),
    comma_list($.object_reference, true),
    optional($._drop_behavior),
  ),

  drop_owned: $ => seq(
    $.keyword_drop,
    $.keyword_owned,
    $.keyword_by,
    comma_list($.identifier, true),
    optional($._drop_behavior),
  ),

};
