"""
Language Detection
Detects the primary language(s) used in the chat
"""

from langdetect import detect, detect_langs, LangDetectException
from collections import Counter
from typing import List, Dict, Any
import logging

logger = logging.getLogger(__name__)

# Language code to name mapping
LANGUAGE_NAMES = {
    'en': 'English',
    'es': 'Spanish',
    'fr': 'French',
    'de': 'German',
    'it': 'Italian',
    'pt': 'Portuguese',
    'nl': 'Dutch',
    'ru': 'Russian',
    'ja': 'Japanese',
    'ko': 'Korean',
    'zh-cn': 'Chinese (Simplified)',
    'zh-tw': 'Chinese (Traditional)',
    'ar': 'Arabic',
    'hi': 'Hindi',
    'he': 'Hebrew',
    'tr': 'Turkish',
    'pl': 'Polish',
    'uk': 'Ukrainian',
    'vi': 'Vietnamese',
    'th': 'Thai',
    'id': 'Indonesian',
    'ms': 'Malay',
    'tl': 'Tagalog',
    'sw': 'Swahili',
    'fa': 'Persian',
    'bn': 'Bengali',
    'ta': 'Tamil',
    'te': 'Telugu',
    'mr': 'Marathi',
    'gu': 'Gujarati',
    'kn': 'Kannada',
    'ml': 'Malayalam',
    'pa': 'Punjabi',
    'ur': 'Urdu',
    'ne': 'Nepali',
    'si': 'Sinhala',
    'my': 'Burmese',
    'km': 'Khmer',
    'lo': 'Lao',
    'el': 'Greek',
    'bg': 'Bulgarian',
    'cs': 'Czech',
    'da': 'Danish',
    'fi': 'Finnish',
    'hu': 'Hungarian',
    'no': 'Norwegian',
    'ro': 'Romanian',
    'sk': 'Slovak',
    'sv': 'Swedish',
    'af': 'Afrikaans',
    'cy': 'Welsh',
    'et': 'Estonian',
    'lv': 'Latvian',
    'lt': 'Lithuanian',
    'sl': 'Slovenian',
    'hr': 'Croatian',
    'sr': 'Serbian',
    'mk': 'Macedonian',
    'sq': 'Albanian',
    'ca': 'Catalan',
    'eu': 'Basque',
    'gl': 'Galician'
}

def detect(messages: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Detect languages used in messages.

    Args:
        messages: List of message dicts

    Returns:
        Dict with primary_language, language_distribution, multilingual
    """
    if not messages:
        return _empty_result()

    language_counts = Counter()
    messages_analyzed = 0

    for msg in messages:
        content = msg.get('content', '')

        # Skip media and very short messages
        if len(content) < 15 or '<Media omitted>' in content:
            continue

        try:
            # Detect language
            lang = detect_language(content)
            if lang:
                language_counts[lang] += 1
                messages_analyzed += 1
        except Exception:
            continue

    if not language_counts:
        return _empty_result()

    # Calculate distribution
    total = sum(language_counts.values())
    language_distribution = {
        LANGUAGE_NAMES.get(lang, lang): round(count / total * 100, 2)
        for lang, count in language_counts.most_common(10)
    }

    # Get primary language
    primary_lang_code = language_counts.most_common(1)[0][0]
    primary_language = LANGUAGE_NAMES.get(primary_lang_code, primary_lang_code)

    # Determine if multilingual (more than one language with >10% share)
    significant_languages = [
        lang for lang, count in language_counts.items()
        if count / total > 0.1
    ]
    multilingual = len(significant_languages) > 1

    return {
        'primary_language': primary_language,
        'primary_language_code': primary_lang_code,
        'language_distribution': language_distribution,
        'multilingual': multilingual,
        'languages_detected': len(language_counts),
        'messages_analyzed': messages_analyzed,
        'language_codes': dict(language_counts.most_common(10))
    }

def detect_language(text: str) -> str:
    """Detect the language of a single text."""
    try:
        from langdetect import detect as lang_detect
        return lang_detect(text)
    except LangDetectException:
        return None
    except Exception:
        return None

def _empty_result() -> Dict[str, Any]:
    """Return empty result structure."""
    return {
        'primary_language': 'Unknown',
        'primary_language_code': 'unknown',
        'language_distribution': {},
        'multilingual': False,
        'languages_detected': 0,
        'messages_analyzed': 0,
        'language_codes': {}
    }
