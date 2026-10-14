export default {

  pragma_statement: $ => seq(
    $.keyword_pragma,
    field('name', $.object_reference),
    optional(choice(
      // ON is reserved, so it is spelled out next to the expression
      seq('=', field('value', choice($._expression, $.keyword_on))),
      seq('(', field('value', $._expression), ')'),
    )),
  ),

};
