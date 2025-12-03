"""
WhatsApp Analyzer - Python NLP Service
FastAPI application for advanced text analysis
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import logging

from analyzers import sentiment, topics, keywords, entities, emoji_analyzer, language, metrics

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="WhatsApp Analyzer NLP Service",
    description="Advanced NLP analysis for WhatsApp chat exports",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request/Response Models
class Message(BaseModel):
    sender: str
    content: str
    timestamp: str

class AnalysisRequest(BaseModel):
    messages: List[Message]
    options: Optional[Dict[str, Any]] = {}

class SentimentResult(BaseModel):
    overall: Dict[str, float]
    by_member: Dict[str, Dict[str, Any]]
    timeline: List[Dict[str, Any]]
    distribution: Dict[str, int]

class TopicsResult(BaseModel):
    topics: List[Dict[str, Any]]
    member_topics: Dict[str, List[int]]
    topic_evolution: List[Dict[str, Any]]

class KeywordsResult(BaseModel):
    keywords: List[Dict[str, Any]]
    by_member: Dict[str, List[Dict[str, Any]]]
    bigrams: List[Dict[str, Any]]
    trigrams: List[Dict[str, Any]]

class EntitiesResult(BaseModel):
    entities: List[Dict[str, Any]]
    by_type: Dict[str, List[str]]
    by_member: Dict[str, List[Dict[str, Any]]]

class EmojiResult(BaseModel):
    top_emojis: List[Dict[str, Any]]
    by_member: Dict[str, List[Dict[str, Any]]]
    sentiment_correlation: Dict[str, float]
    emoji_density: float

class LanguageResult(BaseModel):
    primary_language: str
    language_distribution: Dict[str, float]
    multilingual: bool

class MetricsResult(BaseModel):
    response_times: Dict[str, Any]
    activity_by_hour: Dict[int, int]
    activity_by_day: Dict[int, int]
    peak_hours: List[int]
    peak_days: List[int]
    member_relationships: Dict[str, Any]
    conversation_threads: List[Dict[str, Any]]

class FullAnalysisResponse(BaseModel):
    sentiment: SentimentResult
    topics: TopicsResult
    keywords: KeywordsResult
    entities: EntitiesResult
    emojis: EmojiResult
    language: LanguageResult
    metrics: MetricsResult

# Health check endpoint
@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "whatsapp-nlp",
        "version": "1.0.0"
    }

# Full analysis endpoint
@app.post("/analyze", response_model=FullAnalysisResponse)
async def analyze_chat(request: AnalysisRequest):
    """
    Perform comprehensive NLP analysis on WhatsApp chat messages.
    """
    try:
        messages = [msg.dict() for msg in request.messages]
        options = request.options or {}

        logger.info(f"Analyzing {len(messages)} messages")

        # Run all analyzers
        sentiment_result = sentiment.analyze(messages)
        topics_result = topics.extract(messages, num_topics=options.get('num_topics', 5))
        keywords_result = keywords.extract(messages, top_n=options.get('top_keywords', 30))
        entities_result = entities.extract(messages)
        emoji_result = emoji_analyzer.analyze(messages)
        language_result = language.detect(messages)
        metrics_result = metrics.calculate(messages)

        return FullAnalysisResponse(
            sentiment=sentiment_result,
            topics=topics_result,
            keywords=keywords_result,
            entities=entities_result,
            emojis=emoji_result,
            language=language_result,
            metrics=metrics_result
        )
    except Exception as e:
        logger.error(f"Analysis error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Individual analysis endpoints
@app.post("/analyze/sentiment")
async def analyze_sentiment(request: AnalysisRequest):
    """Perform sentiment analysis only."""
    try:
        messages = [msg.dict() for msg in request.messages]
        return sentiment.analyze(messages)
    except Exception as e:
        logger.error(f"Sentiment analysis error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze/topics")
async def analyze_topics(request: AnalysisRequest):
    """Perform topic modeling only."""
    try:
        messages = [msg.dict() for msg in request.messages]
        num_topics = request.options.get('num_topics', 5) if request.options else 5
        return topics.extract(messages, num_topics=num_topics)
    except Exception as e:
        logger.error(f"Topic analysis error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze/keywords")
async def analyze_keywords(request: AnalysisRequest):
    """Extract keywords only."""
    try:
        messages = [msg.dict() for msg in request.messages]
        top_n = request.options.get('top_keywords', 30) if request.options else 30
        return keywords.extract(messages, top_n=top_n)
    except Exception as e:
        logger.error(f"Keyword extraction error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze/entities")
async def analyze_entities(request: AnalysisRequest):
    """Extract named entities only."""
    try:
        messages = [msg.dict() for msg in request.messages]
        return entities.extract(messages)
    except Exception as e:
        logger.error(f"Entity extraction error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze/emojis")
async def analyze_emojis(request: AnalysisRequest):
    """Analyze emoji usage only."""
    try:
        messages = [msg.dict() for msg in request.messages]
        return emoji_analyzer.analyze(messages)
    except Exception as e:
        logger.error(f"Emoji analysis error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze/metrics")
async def analyze_metrics(request: AnalysisRequest):
    """Calculate activity metrics only."""
    try:
        messages = [msg.dict() for msg in request.messages]
        return metrics.calculate(messages)
    except Exception as e:
        logger.error(f"Metrics calculation error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
