"""
Text Preprocessing Utilities
Common text cleaning and preprocessing functions
"""

import re
from typing import List
import logging

logger = logging.getLogger(__name__)

# URL pattern
URL_PATTERN = re.compile(r'http\S+|www\.\S+')

# Mention pattern
MENTION_PATTERN = re.compile(r'@\w+')

# WhatsApp media patterns
MEDIA_PATTERNS = [
    '<Media omitted>',
    'image omitted',
    'video omitted',
    'audio omitted',
    'sticker omitted',
    'GIF omitted',
    'document omitted',
    'Contact card omitted'
]

def clean_message(text: str, remove_urls: bool = True, remove_mentions: bool = True) -> str:
    """
    Clean a single message for analysis.

    Args:
        text: Raw message text
        remove_urls: Whether to remove URLs
        remove_mentions: Whether to remove @mentions

    Returns:
        Cleaned text
    """
    if not text:
        return ''

    # Check for media placeholder
    for pattern in MEDIA_PATTERNS:
        if pattern.lower() in text.lower():
            return ''

    # Remove URLs
    if remove_urls:
        text = URL_PATTERN.sub('', text)

    # Remove mentions
    if remove_mentions:
        text = MENTION_PATTERN.sub('', text)

    # Normalize whitespace
    text = ' '.join(text.split())

    return text.strip()

def is_meaningful_message(text: str, min_length: int = 3) -> bool:
    """
    Check if a message is meaningful for analysis.

    Args:
        text: Message text
        min_length: Minimum length to consider meaningful

    Returns:
        True if meaningful, False otherwise
    """
    if not text:
        return False

    # Check for media
    for pattern in MEDIA_PATTERNS:
        if pattern.lower() in text.lower():
            return False

    # Check length
    cleaned = clean_message(text)
    if len(cleaned) < min_length:
        return False

    return True

def tokenize(text: str) -> List[str]:
    """
    Simple tokenization for text.

    Args:
        text: Text to tokenize

    Returns:
        List of tokens
    """
    # Clean first
    text = clean_message(text)

    # Convert to lowercase
    text = text.lower()

    # Remove punctuation except apostrophes
    text = re.sub(r"[^\w\s']", ' ', text)

    # Split and filter
    tokens = text.split()
    tokens = [t for t in tokens if len(t) > 1]

    return tokens

def extract_quoted_text(text: str) -> List[str]:
    """
    Extract quoted text from a message.

    Args:
        text: Message text

    Returns:
        List of quoted strings
    """
    # Match text in quotes
    quotes = re.findall(r'"([^"]*)"', text)
    quotes.extend(re.findall(r"'([^']*)'", text))

    return [q.strip() for q in quotes if q.strip()]

def normalize_name(name: str) -> str:
    """
    Normalize a member name.

    Args:
        name: Raw name from chat

    Returns:
        Normalized name
    """
    if not name:
        return 'Unknown'

    # Strip whitespace
    name = name.strip()

    # Check if it's a phone number
    phone_match = re.match(r'^\+?\d{10,}$', name)
    if phone_match:
        return f'Member {name[-4:]}'

    # Remove special characters
    name = re.sub(r'[^\w\s]', '', name)

    # Normalize whitespace
    name = ' '.join(name.split())

    return name if name else 'Unknown'

def extract_phone_number(text: str) -> str:
    """
    Extract a phone number from text.

    Args:
        text: Text that might contain a phone number

    Returns:
        Phone number if found, None otherwise
    """
    # Match common phone patterns
    patterns = [
        r'\+\d{1,3}\s?\d{10,}',  # +1 1234567890
        r'\+\d{10,}',            # +11234567890
        r'\d{10,}'               # 1234567890
    ]

    for pattern in patterns:
        match = re.search(pattern, text)
        if match:
            return match.group(0)

    return None
