"""
Sentiment Analysis using VADER
Optimized for social media and informal text (WhatsApp messages)
"""

from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
from collections import defaultdict
from datetime import datetime
from typing import List, Dict, Any
import logging

logger = logging.getLogger(__name__)

# Initialize VADER analyzer
analyzer = SentimentIntensityAnalyzer()

def analyze(messages: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Perform comprehensive sentiment analysis on messages.

    Args:
        messages: List of message dicts with 'sender', 'content', 'timestamp'

    Returns:
        Dict with overall, by_member, timeline, and distribution results
    """
    if not messages:
        return _empty_result()

    message_sentiments = []
    member_scores = defaultdict(list)
    daily_sentiments = defaultdict(list)

    for msg in messages:
        content = msg.get('content', '')
        sender = msg.get('sender', 'Unknown')
        timestamp = msg.get('timestamp', '')

        # Skip very short messages or media placeholders
        if len(content) < 3 or '<Media omitted>' in content:
            continue

        # Get VADER scores
        scores = analyzer.polarity_scores(content)

        sentiment_data = {
            'sender': sender,
            'timestamp': timestamp,
            'compound': scores['compound'],
            'positive': scores['pos'],
            'negative': scores['neg'],
            'neutral': scores['neu']
        }

        message_sentiments.append(sentiment_data)
        member_scores[sender].append(scores['compound'])

        # Aggregate by date
        try:
            date = _parse_date(timestamp)
            if date:
                daily_sentiments[date].append(scores['compound'])
        except Exception:
            pass

    if not message_sentiments:
        return _empty_result()

    # Calculate overall sentiment
    all_compounds = [s['compound'] for s in message_sentiments]
    overall = {
        'average': sum(all_compounds) / len(all_compounds),
        'positive_ratio': len([c for c in all_compounds if c > 0.05]) / len(all_compounds),
        'negative_ratio': len([c for c in all_compounds if c < -0.05]) / len(all_compounds),
        'neutral_ratio': len([c for c in all_compounds if -0.05 <= c <= 0.05]) / len(all_compounds),
        'total_messages_analyzed': len(message_sentiments)
    }

    # Calculate sentiment label
    if overall['average'] > 0.1:
        overall['label'] = 'positive'
    elif overall['average'] < -0.1:
        overall['label'] = 'negative'
    else:
        overall['label'] = 'neutral'

    # Calculate per-member sentiment
    by_member = {}
    for sender, scores in member_scores.items():
        avg = sum(scores) / len(scores)
        by_member[sender] = {
            'average': round(avg, 4),
            'count': len(scores),
            'label': 'positive' if avg > 0.1 else ('negative' if avg < -0.1 else 'neutral'),
            'positive_ratio': round(len([s for s in scores if s > 0.05]) / len(scores), 4),
            'negative_ratio': round(len([s for s in scores if s < -0.05]) / len(scores), 4)
        }

    # Sort by most positive
    by_member = dict(sorted(by_member.items(), key=lambda x: x[1]['average'], reverse=True))

    # Create timeline data
    timeline = []
    for date in sorted(daily_sentiments.keys()):
        scores = daily_sentiments[date]
        timeline.append({
            'date': date,
            'average': round(sum(scores) / len(scores), 4),
            'positive': round(len([s for s in scores if s > 0.05]) / len(scores), 4),
            'negative': round(len([s for s in scores if s < -0.05]) / len(scores), 4),
            'neutral': round(len([s for s in scores if -0.05 <= s <= 0.05]) / len(scores), 4),
            'message_count': len(scores)
        })

    # Calculate distribution (binned)
    distribution = {
        'very_positive': len([c for c in all_compounds if c >= 0.5]),
        'positive': len([c for c in all_compounds if 0.05 <= c < 0.5]),
        'neutral': len([c for c in all_compounds if -0.05 < c < 0.05]),
        'negative': len([c for c in all_compounds if -0.5 < c <= -0.05]),
        'very_negative': len([c for c in all_compounds if c <= -0.5])
    }

    return {
        'overall': overall,
        'by_member': by_member,
        'timeline': timeline,
        'distribution': distribution
    }

def _parse_date(timestamp: str) -> str:
    """Parse timestamp to date string YYYY-MM-DD."""
    if not timestamp:
        return None

    # Handle ISO format
    if 'T' in timestamp:
        try:
            dt = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
            return dt.strftime('%Y-%m-%d')
        except Exception:
            pass

    # Handle common date formats
    formats = [
        '%Y-%m-%d',
        '%m/%d/%Y',
        '%d/%m/%Y',
        '%m/%d/%y',
        '%d/%m/%y'
    ]

    date_part = timestamp.split(',')[0].split(' ')[0] if ',' in timestamp or ' ' in timestamp else timestamp

    for fmt in formats:
        try:
            dt = datetime.strptime(date_part, fmt)
            return dt.strftime('%Y-%m-%d')
        except ValueError:
            continue

    return None

def _empty_result() -> Dict[str, Any]:
    """Return empty result structure."""
    return {
        'overall': {
            'average': 0,
            'positive_ratio': 0,
            'negative_ratio': 0,
            'neutral_ratio': 0,
            'total_messages_analyzed': 0,
            'label': 'neutral'
        },
        'by_member': {},
        'timeline': [],
        'distribution': {
            'very_positive': 0,
            'positive': 0,
            'neutral': 0,
            'negative': 0,
            'very_negative': 0
        }
    }
