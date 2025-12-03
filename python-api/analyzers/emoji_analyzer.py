"""
Emoji Analysis
Analyzes emoji usage patterns and sentiment correlation
"""

import emoji
from collections import defaultdict, Counter
from typing import List, Dict, Any
import logging

logger = logging.getLogger(__name__)

# Emoji sentiment mapping (common emojis)
EMOJI_SENTIMENT = {
    # Positive
    '😀': 0.8, '😁': 0.8, '😂': 0.9, '🤣': 0.9, '😃': 0.8, '😄': 0.8,
    '😅': 0.6, '😆': 0.8, '😊': 0.8, '😋': 0.7, '😎': 0.7, '😍': 0.9,
    '🥰': 0.9, '😘': 0.8, '😗': 0.6, '😙': 0.6, '😚': 0.7, '🙂': 0.5,
    '🤗': 0.8, '🤩': 0.9, '🥳': 0.9, '😏': 0.4, '😌': 0.6, '😛': 0.6,
    '😜': 0.7, '😝': 0.7, '🤤': 0.5, '👍': 0.7, '👏': 0.8, '🙌': 0.8,
    '🎉': 0.9, '🎊': 0.9, '❤️': 0.9, '💕': 0.9, '💖': 0.9, '💗': 0.9,
    '💙': 0.8, '💚': 0.8, '💛': 0.8, '🧡': 0.8, '💜': 0.8, '🖤': 0.5,
    '✨': 0.7, '🌟': 0.8, '⭐': 0.7, '🔥': 0.7, '💯': 0.9, '✅': 0.6,

    # Negative
    '😞': -0.6, '😔': -0.6, '😟': -0.5, '😕': -0.4, '🙁': -0.5,
    '😣': -0.6, '😖': -0.6, '😫': -0.7, '😩': -0.7, '🥺': -0.3,
    '😢': -0.7, '😭': -0.8, '😤': -0.6, '😠': -0.7, '😡': -0.8,
    '🤬': -0.9, '😈': -0.4, '👿': -0.5, '💀': -0.3, '☠️': -0.4,
    '💔': -0.7, '😰': -0.6, '😨': -0.6, '😱': -0.7, '😳': -0.2,
    '🤮': -0.8, '🤢': -0.7, '👎': -0.7, '❌': -0.5, '💩': -0.3,

    # Neutral
    '😐': 0.0, '😑': 0.0, '😶': 0.0, '🤔': 0.1, '🤨': 0.0,
    '🙄': -0.2, '😬': -0.1, '🤷': 0.0, '👀': 0.1, '🤝': 0.3,
}

def extract_emojis(text: str) -> List[str]:
    """Extract all emojis from text."""
    return [c for c in text if c in emoji.EMOJI_DATA]

def analyze(messages: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Analyze emoji usage in messages.

    Args:
        messages: List of message dicts

    Returns:
        Dict with top_emojis, by_member, sentiment_correlation, emoji_density
    """
    if not messages:
        return _empty_result()

    all_emojis = []
    member_emojis = defaultdict(list)
    messages_with_emojis = 0
    total_messages = 0

    for msg in messages:
        content = msg.get('content', '')
        sender = msg.get('sender', 'Unknown')

        # Skip media
        if '<Media omitted>' in content:
            continue

        total_messages += 1
        emojis = extract_emojis(content)

        if emojis:
            messages_with_emojis += 1
            all_emojis.extend(emojis)
            member_emojis[sender].extend(emojis)

    if not all_emojis:
        return _empty_result()

    # Count all emojis
    emoji_counts = Counter(all_emojis)
    top_emojis = [
        {
            'emoji': em,
            'count': count,
            'percentage': round(count / len(all_emojis) * 100, 2),
            'sentiment': EMOJI_SENTIMENT.get(em, 0.0),
            'name': emoji.demojize(em).strip(':').replace('_', ' ')
        }
        for em, count in emoji_counts.most_common(30)
    ]

    # Per-member emoji usage
    by_member = {}
    for sender, emojis in member_emojis.items():
        if not emojis:
            continue

        member_counts = Counter(emojis)
        by_member[sender] = [
            {
                'emoji': em,
                'count': count,
                'name': emoji.demojize(em).strip(':').replace('_', ' ')
            }
            for em, count in member_counts.most_common(10)
        ]

    # Calculate sentiment correlation
    positive_emojis = sum(1 for em in all_emojis if EMOJI_SENTIMENT.get(em, 0) > 0.3)
    negative_emojis = sum(1 for em in all_emojis if EMOJI_SENTIMENT.get(em, 0) < -0.3)
    neutral_emojis = len(all_emojis) - positive_emojis - negative_emojis

    total = len(all_emojis)
    sentiment_correlation = {
        'positive_ratio': round(positive_emojis / total, 4) if total > 0 else 0,
        'negative_ratio': round(negative_emojis / total, 4) if total > 0 else 0,
        'neutral_ratio': round(neutral_emojis / total, 4) if total > 0 else 0,
        'average_sentiment': round(
            sum(EMOJI_SENTIMENT.get(em, 0) for em in all_emojis) / total, 4
        ) if total > 0 else 0
    }

    # Emoji density
    emoji_density = round(messages_with_emojis / total_messages, 4) if total_messages > 0 else 0

    return {
        'top_emojis': top_emojis,
        'by_member': by_member,
        'sentiment_correlation': sentiment_correlation,
        'emoji_density': emoji_density,
        'total_emojis': len(all_emojis),
        'unique_emojis': len(set(all_emojis)),
        'messages_with_emojis': messages_with_emojis,
        'total_messages': total_messages
    }

def _empty_result() -> Dict[str, Any]:
    """Return empty result structure."""
    return {
        'top_emojis': [],
        'by_member': {},
        'sentiment_correlation': {
            'positive_ratio': 0,
            'negative_ratio': 0,
            'neutral_ratio': 0,
            'average_sentiment': 0
        },
        'emoji_density': 0,
        'total_emojis': 0,
        'unique_emojis': 0,
        'messages_with_emojis': 0,
        'total_messages': 0
    }
