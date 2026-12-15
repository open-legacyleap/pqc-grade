// Native helper in a language with no v1 rules; coverage must flag it
// as an uncovered language rather than silently ignoring it.
#include <string>

std::string normalize(const std::string& input) {
  return input;
}