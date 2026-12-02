#include "tree_sitter/parser.h"
#include <stdlib.h>
#include <string.h>
#include <wctype.h>

enum TokenType {
  DOLLAR_QUOTED_STRING_START_TAG,
  DOLLAR_QUOTED_STRING_END_TAG,
  DOLLAR_QUOTED_STRING,
#ifdef DOLLAR_BODY_TOKEN
  DOLLAR_QUOTED_BODY,
#endif
};

#define MALLOC_STRING_SIZE 1024

typedef struct LexerState {
  char* start_tag;
} LexerState;

void *tree_sitter_sql_external_scanner_create() {
  LexerState *state = malloc(sizeof(LexerState));
  state->start_tag = NULL;
  return state;
}

void tree_sitter_sql_external_scanner_destroy(void *payload) {
  LexerState *state = (LexerState*)payload;
  if (state->start_tag != NULL) {
    free(state->start_tag);
    state->start_tag = NULL;
  }
  free(payload);
}

static char* add_char(char* text, size_t* text_size, char c, int index) {
  if (text == NULL) {
    text = malloc(sizeof(char) * MALLOC_STRING_SIZE);
    *text_size = MALLOC_STRING_SIZE;
  }

  // will break when indexes advances more than MALLOC_STRING_SIZE
  if ((size_t)index + 1 >= *text_size) {
    size_t old_size = *text_size;
    *text_size += MALLOC_STRING_SIZE;
    char* tmp = malloc(*text_size * sizeof(char));
    memcpy(tmp, text, old_size);
    free(text);
    text = tmp;
  }

  text[index] = c;
  text[index + 1] = '\0';
  return text;
}

#ifdef DOLLAR_BODY_TOKEN
static char* add_codepoint(char* tag, size_t* size, int* index, uint32_t c) {
  if (c >= 0x10000) tag = add_char(tag, size, 0xf0 | (c >> 18), ++*index);
  if (c >= 0x800) tag = add_char(tag, size, (c < 0x10000 ? 0xe0 : 0x80) | ((c >> 12) & 0x3f), ++*index);
  if (c >= 0x80) tag = add_char(tag, size, (c < 0x800 ? 0xc0 : 0x80) | ((c >> 6) & 0x3f), ++*index);
  return add_char(tag, size, (c < 0x80 ? c : 0x80 | (c & 0x3f)), ++*index);
}

static uint32_t next_codepoint(const unsigned char **bytes) {
  unsigned char first = *(*bytes)++;
  if (first < 0x80) return first;
  unsigned trailing = first < 0xe0 ? 1 : (first < 0xf0 ? 2 : 3);
  uint32_t c = first & (0x7f >> (trailing + 1));
  while (trailing--) c = (c << 6) | (*(*bytes)++ & 0x3f);
  return c;
}
#endif

// text_size lives on the stack, not the heap. Scanning the body of a dollar-quoted
// string calls this function once per input character (see the DOLLAR_QUOTED_STRING
// loop below, which advances one character and retries whenever no tag is found), and
// the overwhelmingly common case returns at the very first `if` without ever touching
// the buffer. Heap-allocating the size counter made that hot path pay a malloc/free
// per character of every dollar-quoted body.
static char* scan_dollar_string_tag(TSLexer *lexer) {
  char* tag = NULL;
  int index = 0;
  size_t text_size = 0;
  if (lexer->lookahead == '$') {
    tag = add_char(tag, &text_size, '$', index);
    lexer->advance(lexer, false);
  } else {
    return NULL;
  }

  while (lexer->lookahead != '$' && !iswspace(lexer->lookahead) && !lexer->eof(lexer)) {
#ifdef DOLLAR_BODY_TOKEN
    tag = add_codepoint(tag, &text_size, &index, lexer->lookahead);
#else
    tag = add_char(tag, &text_size, lexer->lookahead, ++index);
#endif
    lexer->advance(lexer, false);
  }

  if (lexer->lookahead == '$') {
    tag = add_char(tag, &text_size, lexer->lookahead, ++index);
    lexer->advance(lexer, false);
    return tag;
  } else {
    free(tag);
    return NULL;
  }
}

bool tree_sitter_sql_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  LexerState *state = (LexerState*)payload;
  if (valid_symbols[DOLLAR_QUOTED_STRING_START_TAG] && state->start_tag == NULL) {
    while (iswspace(lexer->lookahead)) lexer->advance(lexer, true);

    char* start_tag = scan_dollar_string_tag(lexer);
    if (start_tag == NULL) {
      return false;
    }
    if (state->start_tag != NULL) {
      free(state->start_tag);
      state->start_tag = NULL;
    }
    state->start_tag = start_tag;
    lexer->result_symbol = DOLLAR_QUOTED_STRING_START_TAG;
    return true;
  }

#ifdef DOLLAR_BODY_TOKEN
  if (state->start_tag != NULL) {
    if (!valid_symbols[DOLLAR_QUOTED_BODY] &&
        !valid_symbols[DOLLAR_QUOTED_STRING_END_TAG]) return false;

    bool body = false;
    while (!lexer->eof(lexer)) {
      lexer->mark_end(lexer);
      const unsigned char *tag = (const unsigned char *)state->start_tag;
      while (*tag) {
        const unsigned char *next = tag;
        if ((uint32_t)lexer->lookahead != next_codepoint(&next)) break;
        tag = next;
        lexer->advance(lexer, false);
      }
      if (!*tag) {
        if (body && valid_symbols[DOLLAR_QUOTED_BODY]) {
          lexer->result_symbol = DOLLAR_QUOTED_BODY;
          return true;
        }
        if (!body && valid_symbols[DOLLAR_QUOTED_STRING_END_TAG]) {
          free(state->start_tag);
          state->start_tag = NULL;
          lexer->mark_end(lexer);
          lexer->result_symbol = DOLLAR_QUOTED_STRING_END_TAG;
          return true;
        }
        return false;
      }
      if (!valid_symbols[DOLLAR_QUOTED_BODY]) return false;
      if (tag == (const unsigned char *)state->start_tag) lexer->advance(lexer, false);
      body = true;
    }
    return false;
  }
#else
  if (valid_symbols[DOLLAR_QUOTED_STRING_END_TAG] && state->start_tag != NULL) {
    while (iswspace(lexer->lookahead)) lexer->advance(lexer, true);

    char* end_tag = scan_dollar_string_tag(lexer);
    if (end_tag != NULL && strcmp(end_tag, state->start_tag) == 0) {
      free(state->start_tag);
      state->start_tag = NULL;
      lexer->result_symbol = DOLLAR_QUOTED_STRING_END_TAG;
      free(end_tag);
      return true;
    }
    if (end_tag != NULL) {
      free(end_tag);
    }
    return false;
  }

#endif

  if (valid_symbols[DOLLAR_QUOTED_STRING]) {
    lexer->mark_end(lexer);
    while (iswspace(lexer->lookahead)) lexer->advance(lexer, true);

    char* start_tag = scan_dollar_string_tag(lexer);
    if (start_tag == NULL) {
      return false;
    }

    if (state->start_tag != NULL && strcmp(state->start_tag, start_tag) == 0) {
      return false;
    }

    char* end_tag = NULL;
    while (true) {
      if (lexer->eof(lexer)) {
        free(start_tag);
        free(end_tag);
        return false;
      }

      end_tag = scan_dollar_string_tag(lexer);
      if (end_tag == NULL) {
        lexer->advance(lexer, false);
        continue;
      }

      if (strcmp(end_tag, start_tag) == 0) {
        free(start_tag);
        free(end_tag);
        lexer->mark_end(lexer);
        lexer->result_symbol = DOLLAR_QUOTED_STRING;
        return true;
      }

      free(end_tag);
      end_tag = NULL;
    }
  }

  return false;
}

unsigned tree_sitter_sql_external_scanner_serialize(void *payload, char *buffer) {
  LexerState *state = (LexerState *)payload;
  if (state == NULL || state->start_tag == NULL) {
    return 0;
  }
  // + 1 for the '\0'
  int tag_length = strlen(state->start_tag) + 1;
  if (tag_length >= TREE_SITTER_SERIALIZATION_BUFFER_SIZE) {
    return 0;
  }

  memcpy(buffer, state->start_tag, tag_length);
#ifndef DOLLAR_BODY_TOKEN
  if (state->start_tag != NULL) {
    free(state->start_tag);
    state->start_tag = NULL;
  }
#endif
  return tag_length;
}

void tree_sitter_sql_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {
  LexerState *state = (LexerState *)payload;
#ifdef DOLLAR_BODY_TOKEN
  free(state->start_tag);
#endif
  state->start_tag = NULL;
  // A length of 1 can't exists.
  if (length > 1) {
    state->start_tag = malloc(length);
    memcpy(state->start_tag, buffer, length);
  }
}
