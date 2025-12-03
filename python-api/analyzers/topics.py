"""
Topic Modeling using Gensim LDA
Extracts main discussion topics from chat messages
"""

from gensim import corpora
from gensim.models.ldamodel import LdaModel
from gensim.parsing.preprocessing import (
    strip_punctuation,
    strip_numeric,
    strip_short,
    remove_stopwords,
    strip_multiple_whitespaces
)
from collections import defaultdict
from typing import List, Dict, Any
import re
import logging

logger = logging.getLogger(__name__)

# Additional stopwords for chat messages
CHAT_STOPWORDS = {
    'ok', 'okay', 'yes', 'no', 'yeah', 'yep', 'nope', 'hi', 'hello', 'hey',
    'bye', 'thanks', 'thank', 'please', 'sorry', 'good', 'great', 'nice',
    'lol', 'haha', 'hahaha', 'lmao', 'omg', 'wow', 'like', 'just', 'really',
    'think', 'know', 'want', 'need', 'got', 'get', 'going', 'come', 'see',
    'make', 'take', 'let', 'sure', 'right', 'well', 'also', 'thing', 'things',
    'one', 'two', 'today', 'tomorrow', 'now', 'later', 'time', 'day', 'week',
    'media', 'omitted', 'image', 'video', 'audio', 'sticker', 'deleted',
    'message', 'https', 'http', 'www', 'com'
}

def preprocess_text(text: str) -> List[str]:
    """Preprocess text for topic modeling."""
    # Convert to lowercase
    text = text.lower()

    # Remove URLs
    text = re.sub(r'http\S+|www\.\S+', '', text)

    # Remove mentions and special patterns
    text = re.sub(r'@\w+', '', text)

    # Remove emojis (keep text only)
    text = re.sub(r'[^\w\s]', ' ', text)

    # Apply gensim preprocessing
    text = strip_punctuation(text)
    text = strip_numeric(text)
    text = strip_multiple_whitespaces(text)
    text = remove_stopwords(text)

    # Tokenize
    tokens = text.split()

    # Filter short words and chat stopwords
    tokens = [t for t in tokens if len(t) > 2 and t not in CHAT_STOPWORDS]

    return tokens

def extract(messages: List[Dict[str, Any]], num_topics: int = 5) -> Dict[str, Any]:
    """
    Extract topics from messages using LDA.

    Args:
        messages: List of message dicts
        num_topics: Number of topics to extract

    Returns:
        Dict with topics, member_topics, and topic_evolution
    """
    if not messages or len(messages) < 10:
        return _empty_result()

    # Group messages by sender
    member_messages = defaultdict(list)
    all_texts = []

    for msg in messages:
        content = msg.get('content', '')
        sender = msg.get('sender', 'Unknown')

        # Skip media and very short messages
        if len(content) < 10 or '<Media omitted>' in content:
            continue

        tokens = preprocess_text(content)
        if len(tokens) >= 2:
            all_texts.append(tokens)
            member_messages[sender].append(tokens)

    if len(all_texts) < 10:
        return _empty_result()

    try:
        # Create dictionary and corpus
        dictionary = corpora.Dictionary(all_texts)

        # Filter extremes
        dictionary.filter_extremes(no_below=2, no_above=0.5)

        if len(dictionary) < 10:
            return _empty_result()

        corpus = [dictionary.doc2bow(text) for text in all_texts]

        # Train LDA model
        lda_model = LdaModel(
            corpus=corpus,
            id2word=dictionary,
            num_topics=num_topics,
            random_state=42,
            passes=10,
            alpha='auto',
            eta='auto'
        )

        # Extract topics with words
        topics = []
        for idx in range(num_topics):
            topic_words = lda_model.show_topic(idx, topn=10)
            words = [{'word': word, 'weight': round(weight, 4)} for word, weight in topic_words]

            # Generate topic label from top words
            label = _generate_topic_label(words[:3])

            topics.append({
                'id': idx,
                'label': label,
                'words': words
            })

        # Calculate member topic distribution
        member_topics = {}
        for sender, texts in member_messages.items():
            topic_counts = defaultdict(int)
            for text in texts:
                bow = dictionary.doc2bow(text)
                if bow:
                    topic_dist = lda_model.get_document_topics(bow)
                    if topic_dist:
                        dominant_topic = max(topic_dist, key=lambda x: x[1])[0]
                        topic_counts[dominant_topic] += 1

            if topic_counts:
                total = sum(topic_counts.values())
                member_topics[sender] = [
                    {
                        'topic_id': tid,
                        'count': count,
                        'percentage': round(count / total * 100, 1)
                    }
                    for tid, count in sorted(topic_counts.items(), key=lambda x: x[1], reverse=True)
                ]

        # Calculate topic evolution over time
        topic_evolution = _calculate_topic_evolution(messages, lda_model, dictionary)

        return {
            'topics': topics,
            'member_topics': member_topics,
            'topic_evolution': topic_evolution
        }

    except Exception as e:
        logger.error(f"Topic modeling error: {str(e)}")
        return _empty_result()

def _generate_topic_label(top_words: List[Dict]) -> str:
    """Generate a human-readable label from top words."""
    if not top_words:
        return "Unknown Topic"

    words = [w['word'].capitalize() for w in top_words]
    return " / ".join(words)

def _calculate_topic_evolution(
    messages: List[Dict],
    lda_model: LdaModel,
    dictionary: corpora.Dictionary
) -> List[Dict]:
    """Calculate how topics evolve over time."""
    from datetime import datetime

    # Group messages by date
    date_topics = defaultdict(lambda: defaultdict(int))

    for msg in messages:
        content = msg.get('content', '')
        timestamp = msg.get('timestamp', '')

        if len(content) < 10 or '<Media omitted>' in content:
            continue

        tokens = preprocess_text(content)
        if len(tokens) < 2:
            continue

        # Get date
        date = None
        if timestamp:
            if 'T' in timestamp:
                try:
                    dt = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
                    date = dt.strftime('%Y-%m-%d')
                except Exception:
                    pass
            else:
                date_part = timestamp.split(',')[0].split(' ')[0]
                date = date_part

        if not date:
            continue

        # Get dominant topic
        bow = dictionary.doc2bow(tokens)
        if bow:
            topic_dist = lda_model.get_document_topics(bow)
            if topic_dist:
                dominant_topic = max(topic_dist, key=lambda x: x[1])[0]
                date_topics[date][dominant_topic] += 1

    # Format evolution data
    evolution = []
    for date in sorted(date_topics.keys()):
        topic_counts = date_topics[date]
        total = sum(topic_counts.values())
        evolution.append({
            'date': date,
            'topics': [
                {
                    'topic_id': tid,
                    'count': count,
                    'percentage': round(count / total * 100, 1)
                }
                for tid, count in sorted(topic_counts.items())
            ],
            'total_messages': total
        })

    return evolution

def _empty_result() -> Dict[str, Any]:
    """Return empty result structure."""
    return {
        'topics': [],
        'member_topics': {},
        'topic_evolution': []
    }
