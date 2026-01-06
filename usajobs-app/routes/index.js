const express = require('express');
const router = express.Router();
const axios = require('axios');

// Homepage Route
router.get('/', function(req, res, next) {
  res.render('index');
});

// Search Route
router.get('/search', async function(req, res, next) {
  try {
    const { keyword, location, jobType, workplace, resultsPerPage, page } = req.query;

    // Validate required keyword
    if (!keyword || keyword.trim() === '') {
      return res.render('results', {
        jobs: [],
        error: 'Please enter a job keyword to search.',
        searchParams: req.query,
        totalPages: 0,
        currentPage: 1
      });
    }

    // Build API query parameters
    const params = {
      Keyword: keyword,
      ResultsPerPage: resultsPerPage || 10,
      Page: page || 1
    };

    // Add optional location
    if (location && location.trim() !== '') {
      params.LocationName = location;
    }

    // Add job type filter
    if (jobType) {
      params.PositionScheduleTypeCode = jobType;
    }

    // Add workplace filter
    if (workplace) {
      params.TeleworkEligible = workplace === 'Remote' ? 'true' : 'false';
      if (workplace === 'Hybrid') {
        params.TeleworkEligible = 'true';
      }
    }

    // Call USAJOBS API
    const response = await axios.get('https://data.usajobs.gov/api/Search', {
      headers: {
        'Host': 'data.usajobs.gov',
        'User-Agent': process.env.USAJOBS_EMAIL,
        'Authorization-Key': process.env.USAJOBS_API_KEY
      },
      params: params
    });

    const data = response.data;
    const jobs = data.SearchResult?.SearchResultItems || [];
    const totalJobs = data.SearchResult?.SearchResultCount || 0;
    const totalPages = Math.ceil(totalJobs / (resultsPerPage || 10));

    res.render('results', {
      jobs: jobs,
      error: null,
      searchParams: req.query,
      totalPages: totalPages,
      currentPage: parseInt(page) || 1,
      totalJobs: totalJobs
    });

  } catch (error) {
    console.error('API Error:', error.message);
    
    let errorMessage = 'An error occurred while searching for jobs. Please try again later.';
    
    if (error.response) {
      if (error.response.status === 401) {
        errorMessage = 'API authentication failed. Please check your API credentials.';
      } else if (error.response.status === 429) {
        errorMessage = 'Too many requests. Please wait a moment and try again.';
      }
    } else if (error.request) {
      errorMessage = 'Unable to connect to USAJOBS API. Please check your internet connection.';
    }

    res.render('results', {
      jobs: [],
      error: errorMessage,
      searchParams: req.query,
      totalPages: 0,
      currentPage: 1
    });
  }
});

// Job Details Route (Optional)
router.get('/job/:id', async function(req, res, next) {
  try {
    const { id } = req.params;
    
    const response = await axios.get('https://data.usajobs.gov/api/Search', {
      headers: {
        'Host': 'data.usajobs.gov',
        'User-Agent': process.env.USAJOBS_EMAIL,
        'Authorization-Key': process.env.USAJOBS_API_KEY
      },
      params: {
        PositionID: id
      }
    });

    const jobs = response.data.SearchResult?.SearchResultItems || [];
    
    if (jobs.length > 0) {
      res.render('job', { job: jobs[0].MatchedObjectDescriptor });
    } else {
      res.status(404).send('Job not found');
    }

  } catch (error) {
    console.error('Error fetching job details:', error.message);
    res.status(500).send('Error loading job details');
  }
});

module.exports = router; 