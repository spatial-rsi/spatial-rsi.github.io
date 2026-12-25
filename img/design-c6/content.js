/* Content of the three parts of the page that are read step by step. No build step: edit and reload.

   simspace, cases and errors are lists of items of one form. A row of tabs picks an item. An item shows one figure.
   The text of the current step is above the figure, and the part of the figure that the step is about stays clear
   while the rest is faded.
     tab: '...'                          text on the tab
     meta, title                         small line and heading above the steps (may be left out)
     figure: {src, width, height, alt}   the figure, as the paper prints it
     row: [x0, y0, x1, y1]               the part of the figure that belongs to this item (omit for the whole figure)
     overview: '...'                     text of the first tab, which shows the whole figure
     question, options, reference        if there is a question, the second step shows it as text with its answer;
     questionBoxes: [[...], [...]]         the boxes of that step: the question line and the input pictures
     steps: [{label, box: [x0, y0, x1, y1], text, result: {text, ok}, stat: {value, note}}]
   An item without question and steps has no step buttons: it shows its text and its figure.
   In cases the steps follow each other in time: they are numbered and have Previous and Next. In the other lists
   the steps are the parts of a figure.
   All boxes are in pixels of the figure. box is the card that stays clear. boxes: [[...], [...]] gives several.
   result.ok picks the mark next to result.text: true for a check, false for a cross, left out for no mark.
   stat is one highlighted number with a short note after it.
   referenceLabel replaces the word "Reference" before the reference. */
window.SUPPLEMENT = {
  documents: [],
  simspace: [
    {
      id: 'classes',
      tab: 'Scene Classes',
      figure: {src: 'img/release-preview/simspace.png', width: 1700, height: 690, alt: 'An input video, six example SimSpace scenes built for it, and a ring chart of the scene types.'},
      overview: 'Example scenes for a question about a room (a), and the distribution of the scene types (b).',
      steps: [
        {
          label: 'Example Scenes',
          box: [250, 8, 1036, 686],
          text: 'One scene for each class. Each scene pairs a question with the poses and sizes of its objects and cameras, from which SimSpace computes the answer (GT).'
        },
        {
          label: 'Scene Distribution',
          box: [1058, 8, 1688, 686],
          text: 'Camera Frame is the largest class with 28.6% of the scenes, followed by Distance with 18.1% and Motion & Time with 16.5%.'
        }
      ]
    },
    {
      id: 'room',
      tab: 'One Room',
      figure: {src: 'img/release-preview/simspace-scene-construction.png', width: 2063, height: 1379, alt: 'Five input views of a bedroom, the scene state that SimSpace keeps for it, and six SimSpace scenes, one per class, each with its question, its computation and the computed answer.'},
      overview: 'One room with its scene state and a scene of each class.',
      steps: [
        {
          label: 'Scene State',
          box: [338, 5, 876, 1373],
          text: 'The scene state specifies the positions, sizes and poses of the objects and cameras.'
        },
        {
          label: 'Scenes',
          box: [886, 5, 2060, 1373],
          text: 'SimSpace poses a question of each class about this geometry and computes every reference answer (GT) from the same state.'
        },
        {
          label: 'Transformations',
          box: [886, 5, 2060, 1373],
          text: 'A scene is also tested after scaling, reflection and an exchange of target and reference. For a direction in the camera frame, scaling keeps the answer, reflection flips left and right, and the exchange reverses it.'
        },
        {
          label: 'Retained Scenes',
          text: 'Scenes stay in memory. A later revision must still answer every tested scene that the default or the current workflow answered correctly.'
        }
      ]
    }
  ],
  errors: [
    {
      id: 'perception',
      tab: 'Perception Error',
      figure: {src: 'img/release-preview/residual-errors.png', width: 2063, height: 1345, alt: 'Three incorrect answers, one per row: a perception error, a program error and a response error.'},
      row: [0, 9, 2063, 479],
      overview: 'Omni3D-Bench. The located table stops at a pillar, so part of the table is not measured.',
      result: {text: 'Answer: 1.27. Reference: 2.108', ok: false},
      question: 'How many objects of the same height as the red armchair would I need to stack to make a structure as long as the table below the tv?',
      reference: '2.108',
      questionBoxes: [[18, 92, 1211, 167], [22, 175, 431, 450]],
      steps: [
        {
          label: 'Workflow',
          box: [464, 175, 1186, 450],
          text: 'The step at fault is in red: Locate the table. The code under the steps is the call of this step.'
        },
        {
          label: 'Measurement',
          box: [1219, 175, 1760, 450],
          text: 'The located table ends at the pillar. 1.16 m is measured, and the rest is not.'
        },
        {
          label: 'Answer',
          box: [1778, 175, 2037, 450],
          text: 'The answer is computed from the measured length.',
          result: {text: 'Answer: 1.27. Reference: 2.108', ok: false}
        }
      ]
    },
    {
      id: 'program',
      tab: 'Program Error',
      figure: {src: 'img/release-preview/residual-errors.png', width: 2063, height: 1345, alt: 'Three incorrect answers, one per row: a perception error, a program error and a response error.'},
      row: [0, 479, 2063, 909],
      overview: 'VSI-U. A recount with min_views=2 drops the two chairs that are seen in one view only.',
      result: {text: 'Answer: 3. Reference: 5', ok: false},
      question: 'How many chair(s) are in this room?',
      reference: '5',
      questionBoxes: [[18, 560, 877, 597], [22, 605, 431, 881]],
      steps: [
        {
          label: 'Workflow',
          box: [464, 605, 1186, 881],
          text: 'The step at fault is in red: Re-run the count. The first count finds five chairs.'
        },
        {
          label: 'Measurement',
          box: [1219, 605, 1760, 881],
          text: 'Five chairs are counted. The recount drops the two that are seen in one view.'
        },
        {
          label: 'Answer',
          box: [1778, 605, 2037, 881],
          text: 'The answer is the count after the recount.',
          result: {text: 'Answer: 3. Reference: 5', ok: false}
        }
      ]
    },
    {
      id: 'response',
      tab: 'Response Error',
      figure: {src: 'img/release-preview/residual-errors.png', width: 2063, height: 1345, alt: 'Three incorrect answers, one per row: a perception error, a program error and a response error.'},
      row: [0, 909, 2063, 1340],
      overview: 'MindCube. The answer departs from the measured offsets, which place option A to the left of the ball.',
      result: {text: 'Answer: B, Dark Brown Sofa. Correct answer: A, Light-Colored Sofa', ok: false},
      question: '… From the viewpoint presented in image 3, what is to the left of the red ball?',
      referenceLabel: 'Correct Answer',
      reference: 'A, Light-Colored Sofa',
      questionBoxes: [[18, 990, 1671, 1027], [22, 1035, 431, 1311]],
      steps: [
        {
          label: 'Workflow',
          box: [464, 1035, 1186, 1311],
          text: 'The step at fault is in red: Answer. The solver notes that the dark brown sofa is visually to the left of the ball in image 3.'
        },
        {
          label: 'Measurement',
          box: [1219, 1035, 1760, 1311],
          text: 'The measured offsets place option A 0.94 m to the left of the ball.'
        },
        {
          label: 'Answer',
          box: [1778, 1035, 2037, 1311],
          text: 'The solver answers B.',
          result: {text: 'Answer: B, Dark Brown Sofa. Correct answer: A, Light-Colored Sofa', ok: false}
        }
      ]
    }
  ],
  cases: [
    {
      id: 'direction',
      questionBoxes: [[0, 702, 1575, 736], [0, 742, 432, 1368]],
      tab: 'Direction',
      meta: 'MindCube',
      title: 'Measuring Each Option in the Camera Frame That the Question Names',
      question: 'From image 2, what is to the right of the brown rugby ball?',
      options: ['A Black sofa', 'B Brown chair and table', 'C Glass wall', 'D Window'],
      referenceLabel: 'Correct Answer',
      reference: 'C, Glass wall',
      figure: {src: 'img/release-preview/paper-cases.png', width: 2475, height: 1368, alt: 'Case-study figure of the paper. Each row shows the input, the previous workflow, the revision with SimSpace scenes, and the adopted workflow.'},
      row: [0, 690, 2475, 1368],
      overview: 'The question names a camera, image 2. Left and right have to be read in the frame of that camera. The workflow was revised on a MindCube validation query, and the solver applies the adopted workflow to this new question.',
      steps: [
        {
          label: 'Previous Workflow',
          box: [448, 740, 911, 1367],
          text: 'The default workflow asks a visual question answering tool about image 2 and takes its reply as the answer.',
          result: {text: 'Answer: D, Window', ok: false}
        },
        {
          label: 'Revision',
          box: [946, 742, 1760, 1356],
          text: 'The revision comes from a MindCube validation query about a black waist bag. The solver records the offset of each option from the reference object. SimSpace tests the revision on Camera Frame scenes of two types, Egocentric View and Pitched Camera.',
          result: {text: 'Each scene is answered correctly', ok: true}
        },
        {
          label: 'Adopted Workflow',
          box: [1791, 740, 2473, 1367],
          text: 'After empirical validation the revised workflow stays in memory, and the solver applies it to this new question. The rugby ball sets the origin, and the camera of image 2 sets the horizontal axis.',
          result: {text: 'Answer: C, Glass wall', ok: true},
          stat: {value: '+9.9 points', note: 'accuracy on MindCube queries with this schema'}
        }
      ]
    },
    {
      id: 'room-area',
      questionBoxes: [[0, 12, 1380, 42], [0, 50, 432, 672]],
      tab: 'Room Area',
      meta: 'VSI-U',
      title: 'Widening the Measurement Range of the Floor Area',
      question: 'What is the size of this room (in square meters)?',
      reference: '13.1 m²',
      figure: {src: 'img/release-preview/paper-cases.png', width: 2475, height: 1368, alt: 'Case-study figure of the paper. Each row shows the input, the previous workflow, the revision with SimSpace scenes, and the adopted workflow.'},
      row: [0, 0, 2475, 678],
      overview: 'The input is a video of the room.',
      steps: [
        {
          label: 'Previous Workflow',
          box: [448, 50, 911, 668],
          text: 'The solver measures the floor area once and answers with it.',
          result: {text: 'Answer: 12.02 m² (8% below the reference)', ok: false}
        },
        {
          label: 'Revision',
          box: [946, 52, 1760, 660],
          text: 'The solver measures the floor area with max_range=9.0, and again with max_range=12.0 if the area is still changing. SimSpace tests the revision on two Floor Area scenes.',
          result: {text: 'Both scenes are answered correctly', ok: true}
        },
        {
          label: 'Adopted Workflow',
          box: [1791, 50, 2473, 668],
          text: 'The wider measurement range covers floor that the previous workflow missed.',
          result: {text: 'Answer: 13.24 m² (1% above the reference)', ok: true}
        }
      ]
    },
    {
      id: 'two-revisions',
      questionBoxes: [[0, 10, 1670, 40], [0, 44, 186, 1072]],
      tab: 'Direction, Two Candidates',
      meta: 'MindCube',
      title: 'Refining a Workflow Through Geometric Comparison',
      question: 'From the viewpoint presented in image 1, what is to the left of the black waist bag?',
      referenceLabel: 'Correct Answer',
      reference: 'D, Black sofa',
      figure: {src: 'img/release-preview/case-accumulated-revisions.png', width: 2063, height: 1081, alt: 'One MindCube validation query in five columns: the previous workflow, the proposal of Candidate 1 with a SimSpace scene, Candidate 1, the proposal of Candidate 2 with a SimSpace scene, and Candidate 2, which is adopted.'},
      overview: 'On a MindCube validation query, the solver moves from asking a visual question answering tool to measuring one option, and then to comparing every option. The agent adopts both changes in a single empirical validation decision.',
      steps: [
        {
          label: 'Previous Workflow',
          box: [204, 42, 606, 1072],
          text: 'The solver asks a visual question answering tool about image 1.',
          result: {text: 'Answer: A, Window', ok: false}
        },
        {
          label: 'Proposal 1',
          box: [633, 42, 902, 1072],
          text: 'The evolver adds a measurement in the camera frame that the question specifies. SimSpace tests the candidate on an Egocentric View scene.',
          result: {text: 'The scene is answered correctly', ok: true}
        },
        {
          label: 'Candidate 1',
          box: [930, 42, 1332, 1072],
          text: 'The solver correctly places the window to the right of the bag, yet still selects it. It measures an option that it has already selected.',
          result: {text: 'Answer: A, Window', ok: false}
        },
        {
          label: 'Proposal 2',
          box: [1359, 42, 1628, 1072],
          text: 'The evolver revises the workflow so that geometric measurements determine the answer. The solver compares the horizontal offsets of all options. SimSpace tests the candidate on a Pitched Camera scene.',
          result: {text: 'The scene is answered correctly', ok: true}
        },
        {
          label: 'Candidate 2',
          box: [1655, 42, 2057, 1072],
          text: 'The comparison identifies the black sofa, 2.42 m to the left of the bag. After empirical validation, the agent adopts both changes together and keeps the workflow in memory.',
          result: {text: 'Answer: D, Black sofa', ok: true}
        }
      ]
    },
    {
      id: 'object-motion',
      questionBoxes: [[0, 10, 1708, 78], [0, 82, 343, 1011]],
      tab: 'Object Motion',
      meta: 'DSI-Bench',
      title: 'Adding Steps That Measure Motion in the Frame of the Object',
      question: 'In this video clip, how is the car\'s location moving in the 3D scene relative to his/her/its starting orientation and location?',
      referenceLabel: 'Correct Answer',
      reference: 'A, Moving Forward and Turning Right',
      figure: {src: 'img/release-preview/case-reference-frame.png', width: 2063, height: 1019, alt: 'One DSI-Bench video question about the motion of a car: four video frames, the previous workflow, the revision with two SimSpace scenes, and the adopted workflow.'},
      overview: 'The question asks for the motion of the car relative to its own starting orientation.',
      steps: [
        {
          label: 'Previous Workflow',
          box: [361, 80, 830, 1011],
          text: 'The solver measures the displacement of the car along the depth axis of the camera and reads −10.84 m as backward.',
          result: {text: 'Answer: D, Moving Backward …', ok: false}
        },
        {
          label: 'Revision',
          box: [857, 80, 1396, 1011],
          text: 'The forward direction of an object must not be inferred from camera depth. SimSpace tests the revision on two Object Motion scenes.',
          result: {text: 'Both scenes are answered correctly', ok: true}
        },
        {
          label: 'Adopted Workflow',
          box: [1423, 80, 2054, 1011],
          text: 'The added steps find the starting direction of the car and set its frame. In this frame the car moves 10.50 m forward.',
          result: {text: 'Answer: A, Moving Forward …', ok: true}
        }
      ]
    },
    {
      id: 'step-removed',
      questionBoxes: [[0, 8, 1873, 38], [0, 46, 334, 602]],
      tab: 'Distance, Step Removed',
      meta: 'SPAR-Bench',
      title: 'Removing a Step That the Measurement Does Not Need',
      question: 'What is the exact distance … from the center of chair (red point) to the center of joined tables (blue point) …?',
      reference: '2.9 m',
      figure: {src: 'img/release-preview/case-step-removal-replacement.png', width: 2063, height: 1351, alt: 'Two distance questions. Each row shows the input, the previous workflow, the revision with SimSpace scenes, and the adopted workflow.'},
      row: [0, 0, 2063, 608],
      overview: 'The question marks a red point on a chair and a blue point on the joined tables.',
      steps: [
        {
          label: 'Previous Workflow',
          box: [353, 46, 898, 602],
          text: 'The solver builds a 3D scene, levels it, locates the two objects and measures the distance.',
          result: {text: 'Answer: 3.20 m'}
        },
        {
          label: 'Revision',
          box: [925, 46, 1483, 602],
          text: 'A rigid change of the coordinate frame does not change a Euclidean distance, so leveling the scene is unnecessary here. SimSpace tests the revision on a Closest-Point Distance scene.',
          result: {text: 'The scene is answered correctly', ok: true}
        },
        {
          label: 'Adopted Workflow',
          box: [1510, 46, 2054, 602],
          text: 'The step that levels the scene is removed. The distance stays the same with one tool call fewer.',
          result: {text: 'Answer: 3.20 m'}
        }
      ]
    },
    {
      id: 'step-replaced',
      questionBoxes: [[0, 622, 1912, 650], [0, 657, 334, 1344]],
      tab: 'Distance, Step Replaced',
      meta: 'SPBench',
      title: 'Replacing the Step That Locates an Object',
      question: 'Measuring from the closest point of each object, what is the distance between the backpack and the radiator …?',
      reference: '4.7 m',
      figure: {src: 'img/release-preview/case-step-removal-replacement.png', width: 2063, height: 1351, alt: 'Two distance questions. Each row shows the input, the previous workflow, the revision with SimSpace scenes, and the adopted workflow.'},
      row: [0, 614, 2063, 1351],
      overview: 'The distance is measured between the closest points of the backpack and the radiator.',
      steps: [
        {
          label: 'Previous Workflow',
          box: [353, 650, 898, 1344],
          text: 'The solver locates the objects, merges their masks and measures the distance.',
          result: {text: 'Answer: 1.10 m', ok: false}
        },
        {
          label: 'Revision',
          box: [925, 650, 1483, 1344],
          text: 'The evolver tells the solver to call ops.ground_per_view on two to four views with the whole description. SimSpace tests the revision on two Closest-Point Distance scenes.',
          result: {text: 'Both scenes are answered correctly', ok: true}
        },
        {
          label: 'Adopted Workflow',
          box: [1510, 650, 2054, 1344],
          text: 'The solver locates the radiator in each view and measures the distance to it.',
          result: {text: 'Answer: 4.73 m', ok: true}
        }
      ]
    }
  ]
};
